import asyncio
from collections import deque, OrderedDict
import json
import logging
import math
import time
import uuid

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteError

from app.config import settings
from app.schemas import (ProductRequest, ComparisonRequest, ProductAnalysis, ProductComparison,
                         Evidence, PairEvidence, Excerpts)
from app.services.gemini_service import generate, GenerationError, read_store
from app.services.scoring import assess, compare
from app.services.product_import import Link, Listing, ListingRequest, ListingResult, import_listing, StoreFields, flipkart_url

app = FastAPI(title="Shopping Guardian API", version="1.0.0",
              openapi_url=None if settings.app_env == "production" else "/openapi.json")
log = logging.getLogger("guardian")
log.setLevel(settings.log_level)
log.addHandler(logging.StreamHandler())
log.propagate = False
slots = asyncio.Semaphore(settings.ai_max_concurrency)
history = OrderedDict()
imports = OrderedDict()


def check_limit(client, history=history):
    now = time.monotonic()
    while history and next(iter(history.values()))[-1] <= now - 3600:
        history.popitem(last=False)
    if client not in history and len(history) >= 50000:
        raise HTTPException(503, "Service busy.", headers={"Retry-After": "60"})
    events = history.setdefault(client, deque())
    while events and events[0] <= now - 3600:
        events.popleft()
    waits = [events[-limit] + window - now for limit, window in (
        (settings.rate_limit_per_minute, 60), (settings.rate_limit_per_hour, 3600)
    ) if len(events) >= limit]
    if waits and max(waits) > 0:
        raise HTTPException(429, "Request limit reached.", headers={
            "Retry-After": str(math.ceil(max(waits)))
        })
    events.append(now)
    history.move_to_end(client)


def failure(status, message, headers=None, **extra):
    return JSONResponse({"detail": message, **extra}, status, headers=headers)


@app.exception_handler(RequestValidationError)
async def invalid(request, exc):
    # Only expose known schema paths. Validation errors may contain full review text.
    fields = set()
    for error in exc.errors():
        path = error["loc"][1:]
        if (len(path) == 1 or (len(path) == 2 and path[0] in ComparisonRequest.model_fields)) and path[-1] in ProductRequest.model_fields:
            fields.add(".".join(path))
    return failure(422, "Check required fields, types, lengths and numeric ranges.", fields=sorted(fields))


@app.exception_handler(StarletteError)
async def api_error(request, exc):
    if isinstance(exc, GenerationError):
        request.state.failures.append(exc.category)
    return failure(exc.status_code, exc.detail, exc.headers)


async def bounded_request(request, call_next):
    limit = settings.max_request_body_size
    length = request.headers.get("content-length", "0")
    if not length.isascii() or not length.isdigit() or len(length) > 18:
        return failure(422, "Invalid content length.")
    if int(length) > limit:
        return failure(413, "Request too large.")
    # Buffer only a bounded body, including when Content-Length is absent.
    if request.method == "POST":
        body = bytearray()
        async for chunk in request.stream():
            if len(body) + len(chunk) > limit:
                return failure(413, "Request too large.")
            body.extend(chunk)
        request._body = bytes(body)
    return await call_next(request)


@app.middleware("http")
async def observe(request: Request, call_next):
    start = time.monotonic()
    rid = uuid.uuid4().hex
    request.state.failures = []
    try:
        response = await bounded_request(request, call_next)
    except Exception:
        response = failure(500, "Unexpected server error.")
    response.headers.update({"X-Request-ID": rid, "X-Content-Type-Options": "nosniff",
                             "Cache-Control": "no-store", "Referrer-Policy": "no-referrer"})
    status = response.status_code
    path = request.url.path.removeprefix(request.scope.get("root_path", ""))
    level = logging.ERROR if status >= 500 else logging.WARNING if status >= 400 else logging.INFO
    log.log(level, json.dumps({
        "request_id": rid, "endpoint": path if path in ("/", "/health", "/ready", "/analyze", "/compare", "/import", "/reviews", "/listing") else "other",
        "status": status, "duration_ms": round(1000 * (time.monotonic() - start), 2),
        "provider_failures": request.state.failures, "rate_limited": status == 429,
        "slow": time.monotonic() - start >= 10,
    }))
    return response


app.add_middleware(CORSMiddleware, allow_origins=settings.origins,
                   allow_methods=["GET", "POST"], allow_headers=["Content-Type"],
                   expose_headers=["Retry-After", "X-Request-ID"])


@app.get("/")
async def root():
    return {"message": "Shopping Guardian API is running"}


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.get("/ready")
async def ready():
    if not settings.ready:
        raise HTTPException(503, "AI configuration missing.")
    return {"status": "ready"}


async def run_ai(request, product, schema):
    check_limit(request.client.host if request.client else "unknown")
    if slots.locked():
        raise HTTPException(503, "Service busy.", headers={"Retry-After": "2"})
    async with slots:
        return await generate(product, schema, request.state.failures)


@app.post("/import", response_model=Listing)
async def import_product(link: Link, request: Request):
    check_limit(request.client.host if request.client else "unknown", imports)
    try:
        return await import_listing(link)
    except HTTPException as exc:
        url = flipkart_url(link.url)
        if exc.status_code not in (502, 504) or not url:
            raise
    check_limit(request.client.host if request.client else "unknown")
    if slots.locked():
        raise HTTPException(503, "Service busy.")
    async with slots:
        details = await read_store(url, StoreFields, request.state.failures)
    return Listing(**details.model_dump(), url=url, store="Flipkart via Gemini",
                   variant="AI extraction · verify price and variant")


@app.post("/listing", response_model=ListingResult)
async def analyze_link(link: ListingRequest, request: Request):
    listing = await import_product(link, request)
    description = (listing.name + "\n" + listing.description).strip()
    data = Excerpts(reviews=description, usage=link.usage)
    evidence = await reviews(data, request)
    return score_listing(listing, link, evidence)


def score_listing(listing, link, evidence):
    description = (listing.name + "\n" + listing.description).strip()
    # Quotes refer to the storefront, never to independent owner feedback.
    # One independent signal per excerpt. Keep a concern if the same line supports both.
    unique = {}
    for finding in evidence.findings:
        key = " ".join(finding.quote.split())
        if key not in unique or finding.kind == "concern":
            unique[key] = finding.model_copy(update={"source": "description"})
    evidence = Evidence(findings=list(unique.values()))
    product = listing.model_copy(update={"description": description, "budget": link.budget, "usage": link.usage})
    return ListingResult(listing=listing, analysis=assess(product, evidence))


@app.post("/reviews", response_model=Evidence)
async def reviews(data: Excerpts, request: Request):
    evidence = await run_ai(request, data, Evidence)
    for finding in evidence.findings:
        quote = " ".join(finding.quote.split())
        if finding.source != "reviews" or quote not in " ".join(data.reviews.split()):
            raise GenerationError("unsupported_evidence", 502)
    return evidence


@app.post("/analyze", response_model=ProductAnalysis)
async def analyze(product: ProductRequest, request: Request):
    return assess(product, await run_ai(request, product, Evidence))


@app.post("/compare", response_model=ProductComparison)
async def compare_products(comparison: ComparisonRequest, request: Request):
    # Canonical ordering keeps the same model input when the user swaps products.
    reverse = comparison.product_a.model_dump_json() > comparison.product_b.model_dump_json()
    pair = ComparisonRequest(product_a=comparison.product_b, product_b=comparison.product_a) if reverse else comparison
    evidence = await run_ai(request, pair, PairEvidence)
    if reverse:
        evidence = PairEvidence(product_a=evidence.product_b, product_b=evidence.product_a)
    if comparison.product_a == comparison.product_b and evidence.product_a != evidence.product_b:
        raise GenerationError("inconsistent_evidence", 502)
    return compare(comparison, evidence)
