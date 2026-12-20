const details = {
  method: "student-v1", coverage: "Partial", overall: 62, gaps: ["Check another price."],
  factors: ["Value 55 = 60% rating + 40% price."],
  findings: [{ kind: "benefit", source: "reviews", quote: "Easy to position", explanation: "Useful for study." }],
};
export const analysis = {
  verdict: "CONSIDER", value_score: 55, risk_score: 35, student_score: 62,
  summary: "Compare more evidence.", pros: [], cons: [], review_analysis: "Check feedback.",
  recommendation: "Check the warranty.", breakdown: details,
};
export const comparison = {
  winner: "A", product_a_score: 62, product_b_score: 53,
  best_for: { product_a: "Reading", product_b: "Travel" },
  comparison: [{ category: "Value", product_a: "55", product_b: "47", winner: "A" }],
  final_reason: "Product A leads by 9 points.", evidence_a: details,
  evidence_b: { ...details, overall: 53, findings: [] },
};
