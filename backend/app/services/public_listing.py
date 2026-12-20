"""Public page metadata only. Pin each connection to a checked address."""
import asyncio
import ipaddress
import json
import logging
import zlib
import re
import socket
from html.parser import HTMLParser
from urllib.parse import urljoin, urlsplit

import httpx
from fastapi import HTTPException

from app.services.gemini_service import TLS_CONTEXT


def target(url):
    try:
        u = urlsplit(url)
        host = (u.hostname or "").encode("idna").decode()
        if (u.scheme == "https" and u.netloc.lower() == host and len(url) <= 2048
                and re.fullmatch(r"[a-z0-9.-]+\.[a-z]{2,63}", host)
                and not host.endswith((".local", ".internal", ".example", ".test", ".invalid"))
                and not re.search(r"[\s\\\x00-\x1f]", url)):
            return host, u._replace(fragment="").geturl()
    except ValueError:
        pass
    raise HTTPException(422, "Use a public HTTPS listing without credentials or a port.")


async def address(host):
    records = await asyncio.get_running_loop().getaddrinfo(
        host + ".", 443, family=socket.AF_INET, type=socket.SOCK_STREAM)
    ips = [ipaddress.IPv4Address(record[4][0]) for record in records]
    if not ips or any(not ip.is_global or ip.is_multicast for ip in ips):
        raise HTTPException(422, "Public storefronts only.")
    return str(ips[0])


def rejected(reason):
    logging.getLogger("guardian").warning(json.dumps({"listing_failure": reason}))
    raise ValueError()


async def fetch(url):
    for _ in range(4):
        host, url = target(url)
        pinned = httpx.URL(url).copy_with(host=await address(host))
        # Separate pool per hop so different origins cannot share a TLS session.
        async with httpx.AsyncClient(verify=TLS_CONTEXT, trust_env=False, timeout=7) as client:
            async with client.stream("GET", pinned, extensions={"sni_hostname": host},
                    headers={"Host": host, "Accept-Encoding": "gzip, identity", "Accept-Language": "en-IN,en;q=0.9", "Accept": "text/html",
                             "User-Agent": "ShoppingGuardian/1.0 (product preview)"}) as r:
                if r.is_redirect and r.headers.get("location"):
                    url = urljoin(url, r.headers["location"])
                    continue
                if r.status_code == 404:
                    raise HTTPException(404, "Product not found.")
                if r.status_code != 200:
                    rejected(f"store_http_{r.status_code}")
                if "text/html" not in r.headers.get("content-type", ""):
                    rejected("not_html")
                encoding = r.headers.get("content-encoding", "identity")
                if encoding not in ("identity", "gzip"):
                    rejected("encoding")
                body = bytearray()
                async for chunk in r.aiter_raw():
                    if len(body) + len(chunk) > 5_000_000:
                        rejected("size")
                    body.extend(chunk)
                if encoding == "gzip":
                    try:
                        decoder = zlib.decompressobj(31)
                        body = decoder.decompress(body, 5_000_001)
                        if not decoder.eof or len(body) > 5_000_000:
                            rejected("gzip_size")
                    except zlib.error:
                        rejected("gzip_invalid")
                return url, body.decode("utf-8", "replace")
    raise ValueError()


class Metadata(HTMLParser):
    def __init__(self):
        super().__init__()
        self.meta = {}
        self.products = []
        self.bullets = []
        self.feature_depth = 0
        self.depth = 0
        self.pay = 0
        self.capture = None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        classes = (a.get("class") or "").split()
        if tag == "div":
            if self.feature_depth or a.get("id") == "feature-bullets":
                self.feature_depth += 1
            if self.depth or (a.get("id") or "").startswith("corePrice"):
                self.depth += 1
        if self.depth and tag == "span" and (self.pay or "priceToPay" in classes):
            self.pay += 1
        if a.get("id") == "acrPopover":
            self.meta.setdefault("stars", a.get("title") or "")
        if tag == "meta" and a.get("content"):
            key = a.get("property") or a.get("name") or a.get("itemprop")
            self.meta.setdefault(key, a["content"])
        if tag == "script" and a.get("type") == "application/ld+json":
            self.capture = "schema"
        elif a.get("id") == "productTitle":
            self.capture = "product_title"
        elif tag == "title":
            self.capture = "title"
        elif self.pay and "a-offscreen" in classes:
            self.capture = "amazon_price"
        elif a.get("id") == "acrCustomerReviewText":
            self.capture = "ratings"
        elif self.pay:
            self.capture = next((k for k in ("a-price-whole", "a-price-symbol", "a-price-fraction")
                                 if k in classes), None)
        elif tag == "h1":
            self.capture = "h1"

    def handle_endtag(self, tag):
        if tag == "div" and self.feature_depth:
            self.feature_depth -= 1
        if tag == "div" and self.depth:
            self.depth -= 1
            if not self.depth:
                self.pay = 0
        if tag == "span" and self.pay:
            self.pay -= 1
        self.capture = None

    def handle_data(self, data):
        if self.feature_depth and data.strip() and len(self.bullets) < 30 and len(data) < 1200:
            self.bullets.append(data.strip())
        if self.capture == "schema":
            try:
                self.collect(json.loads(data))
            except (ValueError, RecursionError):
                pass
        elif self.capture and data.strip():
            self.meta.setdefault(self.capture, data.strip())

    def collect(self, data):
        if isinstance(data, list):
            for entry in data:
                self.collect(entry)
        elif isinstance(data, dict):
            if data.get("@type") in ("Product", "ProductGroup"):
                self.products.append(data)
            for field in ("@graph", "mainEntity"):
                if field in data:
                    self.collect(data[field])


def parse(url, html):
    from app.services.product_import import Listing
    host, url = target(url)
    page = Metadata()
    page.feed(html)
    page.close()
    m = page.meta
    product = next(iter(page.products), {})
    name = product.get("name") or m.get("og:title") or m.get("product_title") or m.get("h1") or m.get("title")
    description = product.get("description") or m.get("og:description") or m.get("description") or ""
    if page.bullets and m.get("product_title"):
        description = " ".join(page.bullets)
    if (not name or re.search(r"captcha|robot check|access denied|just a moment|verify you are human", name, re.I)
            or not (product or m.get("og:title") or m.get("h1") or m.get("product_title"))):
        rejected("no_product_metadata")
    offer = product.get("offers") or {}
    if isinstance(offer, list):
        offer = offer[0] if len(offer) == 1 else {}
    currency = offer.get("priceCurrency") or m.get("product:price:currency") or m.get("priceCurrency")
    raw = offer.get("price") or m.get("product:price:amount") or m.get("price")
    if not raw and host in ("amazon.in", "www.amazon.in") and m.get("amazon_price"):
        if m["amazon_price"].startswith("₹"):
            raw, currency = m["amazon_price"][1:], "INR"
    amazon = host in ("amazon.in", "www.amazon.in")
    if amazon and not raw and m.get("a-price-symbol") == "₹" and m.get("a-price-whole"):
        raw, currency = m["a-price-whole"].rstrip(".") + "." + m.get("a-price-fraction", "00"), "INR"
    stats = product.get("aggregateRating") or {}
    if isinstance(stats, list):
        stats = stats[0] if stats else {}
    rating = count = None
    if isinstance(stats, dict) and str(stats.get("bestRating", 5)) in ("5", "5.0"):
        stars = str(stats.get("ratingValue", ""))
        total = str(stats.get("ratingCount") or stats.get("reviewCount") or "").replace(",", "")
        if amazon:
            stars = m.get("stars", stars).split(" out of")[0]
            total = m.get("ratings", total).replace(",", "").strip("()").split(" ")[0]
        if re.fullmatch(r"[0-5](?:\.\d+)?", stars) and float(stars) <= 5:
            rating = float(stars)
        if re.fullmatch(r"\d{1,12}", total):
            count = int(total)
    amount = str(raw).replace(",", "").strip()
    price = float(amount) if currency == "INR" and re.fullmatch(r"\d{1,9}(\.\d{1,2})?", amount) else None
    stock = str(offer.get("availability")).split("/")[-1]
    if amazon and not price and re.search(r'id="availability"[^>]*>.{0,3000}?Currently unavailable', html, re.S):
        stock = "OutOfStock"
    return Listing(rating=rating, review_count=count, store=host, url=url, name=" ".join(name.split())[:200],
                   description=" ".join(description.split())[:5000], price=price or None,
                   variant=str(product.get("sku") or "Check variant")[:100],
                   available={"InStock": True, "OutOfStock": False}.get(stock))
