const score = n => Number.isInteger(n) && n >= 0 && n <= 100;
const text = value => typeof value === "string" && value.trim().length > 0;
const list = items => Array.isArray(items) && items.every(text);
const winner = id => ["A", "B", "TIE"].includes(id);

function breakdown(data) {
  return data?.method === "student-v1" && score(data.overall) &&
    ["Limited", "Partial", "Strong"].includes(data.coverage) &&
    list(data.factors) && data.factors.length > 0 && list(data.gaps) &&
    Array.isArray(data.findings) && data.findings.every(f =>
      ["benefit", "concern"].includes(f?.kind) && ["description", "reviews"].includes(f.source) &&
      text(f.quote) && text(f.explanation));
}

export function validResult(path, data) {
  if (path === "/analyze") {
    return ["BUY", "CONSIDER", "AVOID"].includes(data?.verdict) &&
      [data.value_score, data.risk_score, data.student_score].every(score) &&
      [data.summary, data.review_analysis, data.recommendation].every(text) &&
      list(data.pros) && list(data.cons) && breakdown(data.breakdown);
  }
  return winner(data?.winner) && breakdown(data.evidence_a) && breakdown(data.evidence_b) &&
    data.product_a_score === data.evidence_a.overall && data.product_b_score === data.evidence_b.overall &&
    text(data.best_for?.product_a) && text(data.best_for?.product_b) && text(data.final_reason) &&
    Array.isArray(data.comparison) && data.comparison.length > 0 &&
    data.comparison.every(row => winner(row?.winner) && [row.category, row.product_a, row.product_b].every(text));
}
