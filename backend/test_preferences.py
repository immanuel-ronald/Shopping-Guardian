import pytest
from fastapi import HTTPException

from app.schemas import ProductRequest, Evidence, PairEvidence, ComparisonRequest
from app.services.scoring import assess, compare
from app.services.product_import import resolve, extract

GOOD = Evidence(findings=[dict(kind="benefit", source="reviews", quote="Bright", explanation="Visibility")])
PAIR = PairEvidence(product_a=GOOD, product_b=GOOD)


def item(price=700, **options):
    return ProductRequest(name="Lamp", description="LED", reviews="Bright", price=price,
                          reference_price=1000, rating=5, review_count=180, **options)


@pytest.mark.parametrize("budget,verdict", [(699, "AVOID"), (700, "BUY"), (701, "BUY")])
def test_budget(budget, verdict):
    result = assess(item(budget=budget, usage="Study"), GOOD)
    assert result.verdict == verdict
    assert result.breakdown.overall == 88
    assert result.breakdown.usage == "Study"


@pytest.mark.parametrize("budget,winner", [(500, "TIE"), (750, "A"), (1200, "A")])
def test_compare_budget(budget, winner):
    a, b = item(budget=budget), item(1000, budget=budget)
    result = compare(ComparisonRequest(product_a=a, product_b=b), PAIR)
    assert result.winner == winner
    if budget == 500:
        assert "Neither" in result.final_reason


@pytest.mark.parametrize("url", ["http://www.gonoise.com/products/a", "https://localhost/products/a",
    "https://www.gonoise.com@other.example/products/x", "https://gonoise.com:123/products/a",
    "https://gonoise.com/products/%2e%2e", "https://gonoise.com/products/a?variant=abc",
    "https://gonoise.com/products/a?variant=1&variant=2", "https://gonoise.com.evil.example/products/a"])
def test_unsupported(url):
    with pytest.raises(HTTPException) as exc:
        resolve(url)
    assert exc.value.status_code == 422


def test_variant():
    parts = resolve("https://www.gonoise.com/products/example?variant=123&tracking=unused")
    listing = extract(dict(title="Watch", description="<p>LED</p><script>ignore</script>", variants=[
        dict(id=1, title="Red", price=20000, available=True),
        dict(id=123, title="Blue", price=29999, available=False)]), *parts)
    assert listing.price == 299.99 and listing.variant == "Blue" and not listing.available
    assert listing.description == "LED" and "tracking" not in listing.url
