"""Optional loopback UI. Fetch listings locally, use only the public API for AI."""
from pathlib import Path
import asyncio

import httpx
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from starlette.middleware.trustedhost import TrustedHostMiddleware

from app.cloud import create_app
from app.main import score_listing
from app.schemas import Evidence, ComparisonRequest, ProductRequest, Excerpts
from app.services.product_import import Link, ListingRequest, import_listing

ORIGIN = "http://127.0.0.1:8765"
REMOTE = "https://shopping-guardian.onrender.com/api/"
reader = FastAPI(openapi_url=None)


async def remote(path, model):
    try:
        async with asyncio.timeout(35), httpx.AsyncClient(timeout=34, trust_env=False) as client:
            response = await client.post(REMOTE + path, json=model.model_dump(exclude_none=True))
            if response.status_code != 200:
                raise HTTPException(response.status_code, "Analysis unavailable.")
            return response.json()
    except (TimeoutError, ValueError, httpx.HTTPError):
        raise HTTPException(503, "Analysis unavailable.") from None


@reader.post("/import")
async def preview(link: Link):
    return await import_listing(link)


@reader.post("/listing")
async def listing(link: ListingRequest):
    item = await import_listing(link)
    text = (item.name + "\n" + item.description).strip()
    response = await remote("reviews", Excerpts(reviews=text, usage=link.usage))
    evidence = Evidence.model_validate(response)
    if any(f.source != "reviews" or " ".join(f.quote.split()) not in " ".join(text.split())
           for f in evidence.findings):
        raise HTTPException(502, "Unsupported evidence.")
    return score_listing(item, link, evidence)


@reader.post("/reviews")
async def reviews(data: Excerpts):
    return await remote("reviews", data)


@reader.post("/analyze")
async def analyze(data: ProductRequest):
    return await remote("analyze", data)


@reader.post("/compare")
async def compare(data: ComparisonRequest):
    return await remote("compare", data)


def factory():
    site = create_app(Path(__file__).resolve().parents[2] / "frontend" / "dist", reader)

    @site.middleware("http")
    async def guard(request: Request, call_next):
        if request.method == "POST":
            if request.headers.get("origin") != ORIGIN:
                return JSONResponse({}, 403)
            size = request.headers.get("content-length", "")
            if not size.isdigit() or len(size) > 6 or int(size) > 262144 or "transfer-encoding" in request.headers:
                return JSONResponse({}, 413)
        return await call_next(request)

    site.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1"])
    return site
