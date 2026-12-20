import React, { useState } from "react";
import { analyzeText } from "../services/api";
import useRequest from "../useRequest";

export default function QuickAnalysis({ listing, usage, disabled }) {
  const [draft, setDraft] = useState("");
  const [result, setResult] = useState(null);
  const { loading, error, run, cancel } = useRequest();
  const text = listing || draft;
  const valid = text.trim() && text.length <= 15000;
  return <section className={listing ? "quick" : "import-panel quick"}>
    {!listing && <>
      <label htmlFor="bulk">Paste reviews or listing text</label>
      <textarea id="bulk" rows="5" disabled={loading || disabled} value={draft}
        placeholder="Paste customer reviews together here. No rating or price required."
        onChange={e => { cancel(); setDraft(e.target.value); setResult(null); }} />
      <small>{draft.length.toLocaleString("en-IN")} / 15,000 characters · Remove personal details before sending to Gemini.</small>
      {text.length > 15000 && <p role="alert">Split the text into smaller batches before analyzing.</p>}
    </>}
    <button type="button" className="btn-secondary" disabled={disabled || !valid}
      onClick={() => loading ? cancel() : run(signal => analyzeText(text, usage, signal),
        data => setResult({ ...data, usage }))}>
      {loading ? "Cancel analysis" : listing ? "Analyze listing" : "Analyze reviews"}
    </button>
    {error && <div role="alert">{error}</div>}
    {result && <div role="status" className="import-preview">
      <strong>{result.usage || "General study"} · {listing ? "Listing" : "Review"} insights</strong>
      {!result.findings.length && <p>No supported benefits or concerns found. Try adding more specific feedback.</p>}
      {result.findings.map((f, index) => <div key={index}>
        <strong>{f.kind === "benefit" ? "Benefit" : "Concern"}</strong> · {f.explanation}
        <blockquote>“{f.quote}”</blockquote>
      </div>)}
      <small>Based only on supplied text. Use manual entry for price, scores and a buying verdict.</small>
    </div>}
  </section>;
}
