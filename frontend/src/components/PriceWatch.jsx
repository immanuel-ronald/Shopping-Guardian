import React, { useState } from "react";
import { importProduct } from "../services/api";
import useRequest from "../useRequest";

const key = "guardian.watch.v1";
const money = value => "₹" + value.toLocaleString("en-IN");
function read() {
  try {
    const items = JSON.parse(localStorage.getItem(key) || "[]");
    return items.filter(i => typeof i.name === "string" && /^https:\/\//i.test(i.url) &&
      Array.isArray(i.history) && i.history.length && i.history.every(h => Number.isFinite(h.price)));
  } catch { return []; }
}

export default function PriceWatch({ preview }) {
  const [items, setItems] = useState(read);
  const [notice, setNotice] = useState("");
  const { loading, error, run } = useRequest();

  function save(next, message) {
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setItems(next);
      setNotice(message);
    } catch { setNotice("Unable to save. Check browser storage permissions."); }
  }

  function record(item, previous) {
    if (!item.price || item.available === false || (previous &&
        (item.url !== previous.url || item.variant !== previous.variant || item.name !== previous.name))) {
      setNotice("Listing changed or unavailable. Check the store before tracking again.");
      return;
    }
    const history = [...(previous?.history || []), { price: item.price, time: Date.now() }].slice(-60);
    const entry = { manual: item.manual, name: item.name, variant: item.variant, url: item.url, history };
    save([entry, ...items.filter(i => i.url !== item.url)], "Price saved on this device.");
  }

  const existing = items.find(i => i.url === preview?.url);
  if (!items.length && !preview?.price) return null;
  return <section className="watch">
    <strong>Price tracker</strong>
    <small>Stores links and prices in this browser. Refresh manually to check for changes. No background checks.</small>
    {preview?.price && <button type="button" className="btn-secondary"
      disabled={loading || preview.available === false || (!existing && items.length >= 10)}
      onClick={() => record(preview, existing)}>{existing ? "Save latest price" : "Track price"}</button>}
    {items.length >= 10 && <small>Remove a listing to track another.</small>}
    {notice && <small role="status">{notice}</small>}
    {error && <p role="alert">{error}</p>}
    {items.map(item => {
      const latest = item.history.at(-1);
      const change = latest.price - (item.history.at(-2)?.price ?? latest.price);
      return <div className="import-preview" key={item.url}>
        <a href={item.url} target="_blank" rel="noreferrer">{item.name} · {item.variant}</a>
        <strong>{money(latest.price)} · {item.history.length === 1 ? "First check" :
          change ? (change < 0 ? "Down " : "Up ") + money(Math.abs(change)) : "Unchanged"}</strong>
        <details><summary>Price history ({item.history.length})</summary>
          {item.history.map(h => <p key={h.time}>{new Date(h.time).toLocaleString()} · {money(h.price)}</p>)}
        </details>
        <div className="import-row">
          {item.manual ? <form onSubmit={e => {
            e.preventDefault();
            record({ ...item, price: Number(e.currentTarget.elements.amount.value) }, item);
            e.currentTarget.reset();
          }}>
            <label>New price (₹)<input type="number" name="amount" required min="0.01" step="0.01" /></label>
            <button type="submit" className="btn-secondary" disabled={loading}>Record price</button>
          </form> : <button type="button" className="btn-secondary" disabled={loading}
            onClick={() => { setNotice(""); run(signal => importProduct(item.url, signal), data => record(data, item)); }}>
            {loading ? "Checking…" : "Refresh price"}</button>}
          <button type="button" className="btn-secondary" disabled={loading}
            onClick={() => save(items.filter(i => i !== item), "Removed.")}>Remove</button>
        </div>
      </div>;
    })}
  </section>;
}
