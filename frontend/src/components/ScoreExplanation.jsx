import React from "react";

export default function ScoreExplanation({ data, name }) {
  if (!data) return null;
  return (
    <section className="score-explanation">
      {data.budget_note && <p className="budget-note">{data.budget_note}</p>}
      {data.usage && <p>Assessed for <strong>{data.usage}</strong></p>}
      <h4>{name ? name + " · " : ""}{data.coverage} evidence coverage</h4>
      {data.gaps.length > 0 && <ul>{data.gaps.map(gap => <li key={gap}>{gap}</li>)}</ul>}
      <details>
        <summary>How the score was calculated · {data.overall}/100</summary>
        <ol>{data.factors.map(item => <li key={item}>{item}</li>)}</ol>
        <small>Student v1 · Scores are rounded. Coverage describes available inputs, not accuracy.</small>
      </details>
      {data.findings.length > 0 && (
        <details>
          <summary>Sources for AI observations ({data.findings.length})</summary>
          {data.findings.map((item, index) => (
            <div key={index} className="finding">
              <strong>{item.kind === "benefit" ? "Benefit" : "Concern"} · {item.source}</strong>
              <blockquote>“{item.quote}”</blockquote>
              <p>{item.explanation}</p>
            </div>
          ))}
        </details>
      )}
    </section>
  );
}
