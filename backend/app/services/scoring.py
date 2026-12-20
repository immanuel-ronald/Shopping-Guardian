"""Student v1. Ratings, price and corroborated text signals are separate inputs."""
from app.schemas import Breakdown, ProductAnalysis, ProductComparison
from app.services.gemini_service import GenerationError


def points(value):
    return int(max(0, min(100, value)) + 0.5)


def normalize(text):
    return " ".join(text.split())


def assess(product, evidence, reference=None):
    seen = set()
    for finding in evidence.findings:
        quote = normalize(finding.quote)
        if quote not in normalize(getattr(product, finding.source)) or quote in seen:
            raise GenerationError("unsupported_evidence", 502)
        seen.add(quote)

    benefits = [f.explanation for f in evidence.findings if f.kind == "benefit"]
    concerns = [f.explanation for f in evidence.findings if f.kind == "concern"]
    reviews = [f.explanation for f in evidence.findings if f.source == "reviews"]
    n = product.review_count if product.rating is not None and product.review_count else 0
    # Shrink sparse ratings toward the scale midpoint with 20 neutral observations.
    rating = points(50 + (20 * product.rating - 50) * (n / (n + 20))) if n else 50
    baseline = reference or getattr(product, "reference_price", None)
    price = 50 if baseline is None else points(50 + 100 * (1 - product.price / baseline))
    utility = 50 + 25 * bool(benefits) - 25 * bool(concerns)
    value = points(0.6 * rating + 0.4 * price)
    risk = points(100 - rating + 20 * bool(concerns))
    student = points(0.6 * utility + 0.4 * value)
    overall = points(0.4 * value + 0.35 * student + 0.25 * (100 - risk))

    gaps = []
    if product.price is None:
        gaps.append("Price unavailable. Value uses a neutral price signal. Verify the current offer.")
    if not n:
        gaps.append("No usable rating and count. Rating signal held at 50.")
    elif n < 20:
        gaps.append("Fewer than 20 ratings. Check a larger sample before relying on the average.")
    if not baseline:
        gaps.append("No comparable price. Check a similar listing before judging value.")
    if not reviews:
        gaps.append("No usable review excerpts. Check recent owner feedback.")
    if not evidence.findings:
        gaps.append("No specific features or drawbacks identified. Check the specifications.")
    coverage = "Limited" if n < 20 or not evidence.findings else "Partial" if gaps else "Strong"

    if n >= 20 and (risk >= 70 or overall < 40):
        verdict = "AVOID"
        reason = "Risk is at least 70 or the overall score is below 40 with 20 or more ratings."
        action = "Look for a lower-risk alternative and check the reported drawbacks."
    elif overall >= 70 and risk <= 35 and not gaps and benefits and not concerns:
        verdict = "BUY"
        reason = "Overall is at least 70, risk is at most 35 and the supplied evidence meets all checks."
        action = "Confirm the listed price, return policy and features before ordering."
    else:
        verdict = "CONSIDER"
        reason = "A buy requires 70 overall, risk at most 35, full coverage, a benefit and no flagged concerns."
        action = (gaps or concerns or ["Compare the features and price with another option."])[0]

    budget_note = None
    if product.budget is not None and product.price is None:
        budget_note = "Budget fit unknown without a price."
    elif product.budget is not None:
        margin = product.budget - product.price
        budget_note = (f"₹{abs(margin):,.2f} over budget" if margin < 0 else
                       f"₹{margin:,.2f} left" if margin else "Exactly on budget")
        budget_note += f" · ₹{product.budget:,.2f} limit"
        if margin < 0:
            verdict = "AVOID"
            reason = "This listing exceeds your spending limit, regardless of its score."
            action = f"Look for an option at or below ₹{product.budget:,.2f}."
    if getattr(product, "available", None) is False:
        verdict = "AVOID"
        reason = "The store reports this listing unavailable."
        action = "Wait for stock or compare another seller."
    if product.usage and not evidence.findings and verdict == "CONSIDER":
        action = f"Check the features needed for {product.usage.lower()} before buying."
    price_note = ("Price signal held at 50 without a benchmark." if baseline is None else
                  f"₹{product.price:,.2f} against ₹{baseline:,.2f} "
                  f"({'other product' if reference else 'comparable price'}).")
    factors = [
        (f"Rating {rating}/100 · {product.rating:g}/5 across {n} ratings, adjusted toward 2.5/5 with 20 neutral ratings."
         if n else "Rating held at 50 without usable ratings."),
        f"Price {price}/100 · {price_note}",
        f"Study utility {utility}/100 · Start at 50, add 25 for a benefit and subtract 25 for a concern, once each.",
        f"Value {value} = 60% rating + 40% price.",
        f"Risk {risk} = 100 − rating + {20 if concerns else 0} for flagged concerns, capped at 100.",
        f"Student fit {student} = 60% study utility + 40% value.",
        f"Overall {overall} = 40% value + 35% student fit + 25% safety (100 − risk).",
    ]
    details = Breakdown(budget_note=budget_note, usage=product.usage,
                        method="student-v1", adjusted_rating=rating, price_signal=price,
                        utility=utility, overall=overall, coverage=coverage, gaps=gaps,
                        factors=factors, findings=evidence.findings)
    return ProductAnalysis(
        verdict=verdict, value_score=value, risk_score=risk, student_score=student,
        summary=f"{overall}/100 overall. {reason}", recommendation=action,
        pros=benefits, cons=concerns, breakdown=details,
        review_analysis=" ".join(reviews) or "No usable customer review excerpts were identified.",
    )


def winner(a, b, margin=0):
    return "TIE" if abs(a - b) <= margin else "A" if a > b else "B"


def compare(pair, evidence):
    a, b = pair.product_a, pair.product_b
    left = assess(a, evidence.product_a, b.price)
    right = assess(b, evidence.product_b, a.price)
    x, y = left.breakdown, right.breakdown
    result = winner(x.overall, y.overall, 3)
    rows = []
    for name, first, second in [
        ("Value", left.value_score, right.value_score),
        ("Student fit", left.student_score, right.student_score),
        ("Risk (lower is better)", left.risk_score, right.risk_score),
    ]:
        rows.append(dict(category=name, product_a=str(first), product_b=str(second),
                         winner=winner(second, first) if name.startswith("Risk") else winner(first, second)))
    difference = abs(x.overall - y.overall)
    reason = ("Within the 3-point tie margin." if result == "TIE" else
              f"Product {result} leads by {difference} points.")
    if a.budget is not None:
        fits_a, fits_b = a.price <= a.budget, b.price <= a.budget
        if not fits_a and not fits_b:
            result, reason = "TIE", "Neither product fits your budget. Choose neither at these prices."
        elif fits_a != fits_b:
            result = "A" if fits_a else "B"
            reason = f"Only product {result} fits your budget. Affordability takes priority over score."
        else:
            reason += " Both fit your budget."
    reason += f" A scores {x.overall} and B scores {y.overall}. Each price is compared with the other listing."
    if x.gaps or y.gaps:
        reason += " Evidence is incomplete. Check the gaps before choosing."
    if left.verdict == right.verdict == "AVOID":
        reason += " Both products meet the avoid criteria."
    return ProductComparison(
        winner=result, product_a_score=x.overall, product_b_score=y.overall,
        evidence_a=x, evidence_b=y, comparison=rows, final_reason=reason,
        best_for=dict(product_a=(left.pros or [left.recommendation])[0],
                      product_b=(right.pros or [right.recommendation])[0]),
    )
