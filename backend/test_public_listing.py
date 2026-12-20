import asyncio
from unittest.mock import AsyncMock

import pytest
from fastapi import HTTPException

from app.services.public_listing import address, parse, target


@pytest.mark.parametrize("url", ["http://store.com", "https://a.com@store.com", "https://localhost",
                                  "https://127.0.0.1", "https://[::1]", "https://store.com:80",
                                  "https://abc.com\\@test.com", "https://internal.local"])
def test_public_only(url):
    with pytest.raises(HTTPException):
        target(url)


@pytest.mark.parametrize("ip", ["10.0.0.1", "127.0.0.1", "169.254.169.254", "224.1.1.1"])
def test_block_mixed_dns(ip, monkeypatch):
    async def check():
        records = [(None, None, None, None, (v, 443)) for v in ("8.8.8.8", ip)]
        monkeypatch.setattr(asyncio.get_running_loop(), "getaddrinfo", AsyncMock(return_value=records))
        with pytest.raises(HTTPException):
            await address("store.com")
    asyncio.run(check())


def test_amazon_ignores_ad_and_uses_main_offer():
    page = '<span class="a-price-whole">150</span><h1>About</h1><span id="productTitle">Watch</span>'
    url = "https://www.amazon.in/dp/ABC"
    assert parse(url, page).price is None
    item = parse(url, page + '<div id="corePriceDisplay"><span class="priceToPay">'
                 '<span class="a-offscreen">₹1,299.50</span></span></div>')
    assert item.name == "Watch" and item.price == 1299.5


def test_structured_product():
    page = """<script type="application/ld+json">{"@graph":[{"@type":"Product","name":"Lamp",
    "offers":{"price":"899","priceCurrency":"INR"}}]}</script>"""
    assert parse("https://www.flipkart.com/item", page).price == 899
    assert parse("https://store.com/item", page.replace("INR", "USD")).price is None


def test_split_amazon_price():
    html = """<span id="productTitle">Headphones</span>
    <div id="corePriceDisplay_desktop_feature_div"><span class="a-price priceToPay">
    <span class="a-offscreen"> </span><span class="a-price-symbol">₹</span>
    <span class="a-price-whole">1,349</span><span class="a-price-fraction">50</span></span>
    <span class="a-offscreen">₹1,999</span></div>
    <span id="acrPopover" title="4.1 out of 5 stars"></span><span id="acrCustomerReviewText">(57,459)</span>"""
    item = parse("https://www.amazon.in/dp/B07GQD4K6L", html)
    assert (item.price, item.rating, item.review_count) == (1349.5, 4.1, 57459)
