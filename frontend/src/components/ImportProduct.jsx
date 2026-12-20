import React, { useState, useId } from "react";
import QuickAnalysis from "./QuickAnalysis";
import PriceWatch from "./PriceWatch";
import { Link2 } from "lucide-react";
import AnalysisResults from "./AnalysisResults";
import { analyzeLink, importProduct } from "../services/api";
import useRequest from "../useRequest";

export default function ImportProduct({ onApply, disabled, primary, usage, budget }) {
  const id = useId();
  const [url, setUrl] = useState("");
  const [result, setResult] = useState(null);
  const [preview, setPreview] = useState(null);
  const [paste, setPaste] = useState("");
  const [amount, setAmount] = useState("");
  const [source, setSource] = useState(null);
  const { loading, error, run, cancel } = useRequest();

  function apply() {
    onApply({ name: preview.name, description: preview.description, price: String(preview.price ?? ""),
      rating: String(preview.rating ?? ""), review_count: String(preview.review_count ?? ""), reviews: "", reference_price: "" });
    setSource(preview);
    setResult(null); setPreview(null);
    setUrl("");
  }

  return (
    <div className="import-panel">
      <label htmlFor={id}><Link2 size={16} /> Import a product (optional)</label>
      <div className="import-row">
        <input id={id} type="url" maxLength={2048} value={url} disabled={disabled || loading}
          placeholder="Paste an Amazon, Flipkart or other HTTPS link"
          onChange={e => { cancel(); setResult(null); setPreview(null); setPaste(""); setAmount(""); setUrl(e.target.value); }} />
        <button type="button" className="btn-secondary" disabled={disabled || (!loading && !url.trim())}
          onClick={() => { setResult(null); setPreview(null); loading ? cancel() : run(signal => importProduct(url.trim(), signal), setPreview); }}>
          {loading ? "Cancel import" : "Preview"}
        </button>
      </div>
      {primary && <button className="btn-primary" type="button"
        disabled={loading || disabled || !url.trim() || (budget && !(Number(budget) > 0 && Number(budget) <= 100000000))}
        onClick={() => {
          setResult(null);
          setPreview(null);
          run(signal => analyzeLink(url.trim(), usage, budget, signal), data => {
            setPreview(data.listing);
            setResult(data.analysis);
          });
        }}>Analyze link</button>}
      <small>Use a public HTTPS listing. Some stores block previews. Avoid private links. Flipkart links may be read by Gemini. Verify extracted prices.</small>
      {error && <div role="alert" className="error-box">{error}</div>}
      {error && !preview && /^https:\/\/[a-z0-9.-]+\//i.test(url.trim()) &&
        <div className="quick import-preview">
          <label htmlFor={id + "-paste"}>Paste the listing from this store</label>
          <textarea id={id + "-paste"} value={paste} onChange={e => setPaste(e.target.value)}
            placeholder="Product name on the first line, then specs or reviews" />
          <label htmlFor={id + "-amount"}>Observed price (₹, optional)</label>
          <input id={id + "-amount"} type="number" min="0.01" step="0.01" value={amount}
            onChange={e => setAmount(e.target.value)} />
          <small>Up to 5,000 characters. Check the price yourself. Saved prices for this link are updated manually.</small>
          <button type="button" className="btn-secondary"
            disabled={!paste.trim() || paste.length > 5000 || (amount !== "" && !(Number(amount) > 0))}
            onClick={() => {
              cancel();
              setPreview({ name: paste.trim().split("\n")[0].slice(0, 200), description: paste.trim(),
                store: "Pasted listing", variant: "Manual check", manual: true, available: null,
                url: url.trim(), price: Number(amount) || null });
            }}>Preview pasted listing</button>
        </div>}
      {result && preview && <AnalysisResults product={preview} result={result}
        onReset={() => { setResult(null); setPreview(null); setUrl(""); }} />}
      {preview && <div className="import-preview" role="status">
        <strong>{preview.name} · {preview.price ? '₹' + preview.price.toLocaleString('en-IN') : 'INR price unavailable'}</strong>
        <p>{preview.store} · {preview.variant} · {preview.available === null ? "Stock unknown" : preview.available ? "Listed in stock" : "Listed out of stock"}</p>
        <p>{preview.description.slice(0, 220) || "Add a description manually."}</p>
        {!result && <QuickAnalysis listing={preview.name + "\n" + preview.description}
          usage={usage} disabled={disabled} />}
        <small>Applying replaces this product’s fields and clears pasted reviews and benchmark. Check the price and variant.</small>
        <button className="btn-secondary" type="button" disabled={disabled} onClick={apply}>Use these details</button>
      </div>}
      {primary && <PriceWatch preview={preview} />}
      {source && <p className="source-note">Imported from <a href={source.url} target="_blank" rel="noreferrer">{source.store} · {source.variant}</a>.
        {" "}Confirm the price and check the rating and count.</p>}
    </div>
  );
}
