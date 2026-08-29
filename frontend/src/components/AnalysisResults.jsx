import React from "react";
import VerdictBadge from "./VerdictBadge";
import ScoreCard from "./ScoreCard";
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
            ₹{Number(product.price).toLocaleString("en-IN")} • {product.rating}/5 ⭐ ({Number(product.review_count).toLocaleString("en-IN")} reviews)
          </p>
        </div>
        <button onClick={onReset} className="btn-secondary btn-icon">
          <RotateCcw size={16} />
          Analyze Another Product
        </button>
      </div>

      <div className="verdict-section">
        <VerdictBadge verdict={result.verdict} />
        <ScoreCard title="Value Score" score={result.value_score} type="primary" subtitle="Value per Rupee" />
        <ScoreCard title="Risk Score" score={result.risk_score} type="risk" subtitle="Risk & Disappointment" />
        <ScoreCard title="Student Score" score={result.student_score} type="secondary" subtitle="Suitability for Students" />
      </div>

      <div className="card summary-card">
        <div className="section-title">
          <Lightbulb size={20} className="icon-yellow" />
          <h3>AI Verdict Summary</h3>
        </div>
        <p className="summary-text">{result.summary}</p>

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
