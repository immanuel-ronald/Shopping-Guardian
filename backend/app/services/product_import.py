"""Read public Shopify product metadata from a fixed set of Indian storefronts."""
import asyncio
from html.parser import HTMLParser
import json
import re
from urllib.parse import parse_qs, urlsplit

import httpx
from fastapi import HTTPException
from pydantic import Field

from app.services.public_listing import fetch, parse, target
from app.schemas import StrictModel, Usage, ProductAnalysis
from app.services.gemini_service import TLS_CONTEXT

STORES = {"boat-lifestyle.com": "boAt", "gonoise.com": "Noise"}
slots = asyncio.Semaphore(3)


class Link(StrictModel):
    url: str = Field(min_length=1, max_length=2048)


class StoreFields(StrictModel):
    name: str = Field(min_length=1, max_length=200)
    rating: float | None = Field(default=None, ge=0, le=5)
    review_count: int | None = Field(default=None, ge=0)
    price: float | None = Field(gt=0)
    description: str = Field(max_length=5000)
    available: bool | None


class Listing(StoreFields):
    store: str
    url: str
    variant: str


def flipkart_url(url):
    parsed = urlsplit(url)
    if parsed.netloc.lower() not in ("www.flipkart.com", "flipkart.com") or parsed.scheme != "https":
        return None
    if not re.fullmatch(r"/[a-zA-Z0-9_-]{1,300}/p/itm[a-zA-Z0-9]{6,40}/?", parsed.path):
        return None
    pid = parse_qs(parsed.query).get("pid", [""])[0]
    query = "?pid=" + pid if re.fullmatch("[A-Z0-9]{8,32}", pid) else ""
    return "https://www.flipkart.com" + parsed.path.rstrip("/") + query


class ListingRequest(Link):
    budget: float | None = Field(default=None, gt=0, le=100000000)
    usage: Usage | None = None


class ListingResult(StrictModel):
    listing: Listing
    analysis: ProductAnalysis


def resolve(url):
    try:
        parsed = urlsplit(url)
        domain = parsed.netloc.lower().removeprefix("www.")
        handle = re.fullmatch(r"/products/([A-Za-z0-9_-]{1,180})/?", parsed.path)
        variants = parse_qs(parsed.query, keep_blank_values=True).get("variant", [])
        if parsed.scheme == "https" and domain in STORES and handle and (
            not variants or len(variants) == 1 and re.fullmatch("[0-9]{1,22}", variants[0])
        ):
            return domain, handle[1], variants[0] if variants else None
    except ValueError:
        pass
    raise HTTPException(422, "Use a direct HTTPS product link from boAt or Noise.")


class Description(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
        self.hidden = False

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style"):
            self.hidden = True

    def handle_endtag(self, tag):
        if tag in ("script", "style"):
            self.hidden = False

    def handle_data(self, data):
        if not self.hidden:
            self.parts.append(data)


def extract(data, domain, handle, variant):
    choices = data["variants"]
    if variant:
        selected = next((v for v in choices if str(v["id"]) == variant), None)
        if selected is None:
            raise HTTPException(404, "Variant not found.")
    else:
        selected = next((v for v in choices if v["available"]), choices[0])
    parser = Description()
    parser.feed(data.get("description") or "")
    description = " ".join(" ".join(parser.parts).split())[:5000]
    if type(selected["price"]) is not int or type(selected["id"]) is not int:
        raise ValueError()
    return Listing(store=STORES[domain], name=data["title"], price=selected["price"] / 100,
                   url=f"https://www.{domain}/products/{handle}?variant={selected['id']}",
                   variant=selected["title"], available=selected["available"], description=description)


async def import_listing(link):
    host, url = target(link.url)
    shop = host.removeprefix('www.') in STORES
    if slots.locked():
        raise HTTPException(503, "Import busy. Try later.")
    try:
        if not shop:
            async with slots, asyncio.timeout(12):
                return parse(*await fetch(url))
        domain, handle, variant = resolve(url)
        async with slots, asyncio.timeout(10), httpx.AsyncClient(
            trust_env=False, verify=TLS_CONTEXT, follow_redirects=False, timeout=8
        ) as client:
            async with client.stream("GET", f"https://www.{domain}/products/{handle}.js",
                                     headers={"Accept-Encoding": "identity"}) as response:
                if response.status_code == 404:
                    raise HTTPException(404, "Product not found.")
                if response.status_code != 200 or response.headers.get("content-encoding", "identity") != "identity":
                    raise ValueError()
                body = bytearray()
                async for chunk in response.aiter_raw():
                    if len(body) + len(chunk) > 1024 * 1024:
                        raise ValueError()
                    body.extend(chunk)
            return extract(json.loads(body), domain, handle, variant)
    except (TimeoutError, httpx.TimeoutException):
        raise HTTPException(504, "Store timed out.") from None
    except (OSError, AttributeError, httpx.HTTPError, ValueError, TypeError, KeyError, IndexError, RecursionError, OverflowError):
        raise HTTPException(502, "Product information unavailable. Enter details manually.") from None
