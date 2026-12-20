from typing import Annotated, Literal
from pydantic import BaseModel, ConfigDict, Field, model_validator


class StrictModel(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid", str_strip_whitespace=True,
                              allow_inf_nan=False)


class Excerpts(StrictModel):
    reviews: str = Field(min_length=1, max_length=15000)
    usage: Literal["Study", "Programming", "Gaming", "Creative work", "Travel", "Online classes"] | None = None


class ProductRequest(StrictModel):
    budget: float | None = Field(default=None, gt=0, le=100000000)
    usage: Literal["Study", "Programming", "Gaming", "Creative work", "Travel", "Online classes"] | None = None
    name: str = Field(min_length=1, max_length=200)
    price: float = Field(gt=0)
    reference_price: float | None = Field(default=None, gt=0)
    rating: float = Field(ge=0, le=5)
    review_count: int = Field(ge=0)
    description: str = Field(min_length=1, max_length=5000)
    reviews: str = Field(default="", max_length=15000)


class ComparisonRequest(StrictModel):
    product_a: ProductRequest
    product_b: ProductRequest

    @model_validator(mode="after")
    def same_preferences(self):
        a, b = self.product_a, self.product_b
        if (a.budget, a.usage) != (b.budget, b.usage):
            raise ValueError("Use the same budget and usage for both products")
        return self


Score = Annotated[int, Field(ge=0, le=100)]
Text = Annotated[str, Field(min_length=1, max_length=4000)]
Winner = Literal["A", "B", "TIE"]


class Finding(StrictModel):
    kind: Literal["benefit", "concern"]
    source: Literal["description", "reviews"]
    quote: str = Field(min_length=1, max_length=180)
    explanation: str = Field(min_length=1, max_length=300)


class Evidence(StrictModel):
    findings: list[Finding] = Field(max_length=6)


class Citation(StrictModel):
    kind: Literal["benefit", "concern"]
    line: int = Field(ge=1)
    explanation: str = Field(min_length=1, max_length=300)


class Citations(StrictModel):
    findings: list[Citation] = Field(max_length=6)


class PairEvidence(StrictModel):
    product_a: Evidence
    product_b: Evidence


class Breakdown(StrictModel):
    budget_note: Text | None = None
    usage: Text | None = None
    method: Literal["student-v1"]
    adjusted_rating: Score
    price_signal: Score
    utility: Score
    overall: Score
    coverage: Literal["Limited", "Partial", "Strong"]
    gaps: list[Text]
    factors: list[Text]
    findings: list[Finding]


class ProductAnalysis(StrictModel):
    verdict: Literal["BUY", "CONSIDER", "AVOID"]
    value_score: Score
    risk_score: Score
    student_score: Score
    summary: Text
    pros: list[Text] = Field(max_length=20)
    cons: list[Text] = Field(max_length=20)
    review_analysis: Text
    recommendation: Text
    breakdown: Breakdown


class ComparisonCategory(StrictModel):
    category: Text
    product_a: Text
    product_b: Text
    winner: Winner


class BestFor(StrictModel):
    product_a: Text
    product_b: Text


class ProductComparison(StrictModel):
    winner: Winner
    product_a_score: Score
    product_b_score: Score
    best_for: BestFor
    comparison: list[ComparisonCategory] = Field(min_length=1, max_length=20)
    final_reason: Text
    evidence_a: Breakdown
    evidence_b: Breakdown
