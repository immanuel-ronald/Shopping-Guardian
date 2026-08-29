from pydantic import BaseModel


class ProductRequest(BaseModel):
    name: str
    price: float
    rating: float
    review_count: int
    description: str
    reviews: str = ""


class ProductAnalysis(BaseModel):
    verdict: str
    value_score: int
    risk_score: int
    student_score: int
    summary: str
    pros: list[str]
    cons: list[str]
    review_analysis: str
    recommendation: str


class ComparisonRequest(BaseModel):
    product_a: ProductRequest
    product_b: ProductRequest


class ComparisonCategory(BaseModel):
    category: str
    product_a: str
    product_b: str
    winner: str


class BestFor(BaseModel):
    product_a: str
    product_b: str


class ProductComparison(BaseModel):
    winner: str
    product_a_score: int
    product_b_score: int
    best_for: BestFor
    comparison: list[ComparisonCategory]
    final_reason: str
