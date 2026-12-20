import React from "react";
import { MessageSquareText } from "lucide-react";

export default function ReviewInsights({ analysis }) {
  if (!analysis) return null;

  return (
    <div className="card review-card">
      <div className="section-title">
        <MessageSquareText size={20} className="icon-blue" />
        <h3>Review Analysis</h3>
      </div>
      <p className="review-text">{analysis}</p>
      <small>AI can flag patterns but cannot verify review authenticity.</small>
    </div>
  );
}
