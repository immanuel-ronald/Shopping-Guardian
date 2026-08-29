import React from "react";

export default function ScoreCard({ title, score, type = "primary", subtitle }) {
  const getProgressColor = () => {
    if (type === "risk") {
      if (score < 30) return "#10b981"; // Low risk (good)
      if (score < 60) return "#f59e0b"; // Medium risk
      return "#ef4444"; // High risk (bad)
    }
    if (score >= 75) return "#10b981";
    if (score >= 50) return "#f59e0b";
    return "#ef4444";
  };

  return (
    <div className={`score-card score-card-${type}`}>
      <span className="score-title">{title}</span>
      <div className="score-value-container">
        <span className="score-value" style={{ color: getProgressColor() }}>
          {score}
        </span>
        <span className="score-max">/ 100</span>
      </div>
      <div className="score-bar-bg">
        <div
          className="score-bar-fill"
          style={{
            width: `${Math.min(100, Math.max(0, score))}%`,
            backgroundColor: getProgressColor(),
          }}
        />
      </div>
      {subtitle && <span className="score-subtitle">{subtitle}</span>}
    </div>
  );
}
