import React from "react";
import VerdictBadge from "./VerdictBadge";
import ScoreCard from "./ScoreCard";
import ScoreExplanation from "./ScoreExplanation";
import ReviewInsights from "./ReviewInsights";
import { CheckCircle, XCircle, Lightbulb, RotateCcw } from "lucide-react";

export default function AnalysisResults({ product, result, onReset }) {
  if (!result) return null;

  return (
    <div className="results-container">
      <div className="results-header">
        <div>
          <h2 className="product-title">{product.name}</h2>
          <p className="product-meta">
            {product.price ? "₹" + Number(product.price).toLocaleString("en-IN") : "Price unavailable"} •{" "}
            {product.rating == null ? "Rating unavailable" : product.rating + "/5 ⭐"}
            {product.review_count != null && " (" + Number(product.review_count).toLocaleString("en-IN") + " ratings)"}
          </p>
        </div>
        <button onClick={onReset} className="btn-secondary btn-icon">
          <RotateCcw size={16} />
          Analyze Another Product
        </button>
      </div>

      <div className="verdict-section">
        <VerdictBadge verdict={result.verdict} />
        <ScoreCard title="Value Score" score={result.value_score} type="primary" subtitle="Rating and relative price" />
        <ScoreCard title="Risk Score" score={result.risk_score} type="risk" subtitle="Risk & Disappointment" />
        <ScoreCard title="Student Score" score={result.student_score} type="secondary" subtitle="Suitability for Students" />
      </div>

      <div className="card summary-card">
        <div className="section-title">
          <Lightbulb size={20} className="icon-yellow" />
          <h3>Why this verdict?</h3>
        </div>
        <p className="summary-text">{result.summary}</p>
        <ScoreExplanation data={result.breakdown} />

        {result.recommendation && (
          <div className="recommendation-box">
            <strong>Recommendation: </strong> {result.recommendation}
          </div>
        )}
      </div>

      <div className="content-grid">
        <div className="card pros-card">
          <div className="section-title">
            <CheckCircle size={20} className="icon-green" />
            <h3>Pros & Highlights</h3>
          </div>
          <ul className="pros">
            {!result.pros.length && <li>No specific benefit identified.</li>}
            {result.pros?.map((pro, index) => (
              <li key={index}>{pro}</li>
            ))}
          </ul>
        </div>

        <div className="card cons-card">
          <div className="section-title">
            <XCircle size={20} className="icon-red" />
            <h3>Cons & Warnings</h3>
          </div>
          <ul className="cons">
            {!result.cons.length && <li>No specific concern identified. Check the listing before purchase.</li>}
            {result.cons?.map((con, index) => (
              <li key={index}>{con}</li>
            ))}
          </ul>
        </div>
      </div>

      <ReviewInsights analysis={result.review_analysis} />
    </div>
  );
}
