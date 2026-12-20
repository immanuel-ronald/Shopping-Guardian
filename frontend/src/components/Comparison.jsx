import useRequest from "../useRequest";
import ScoreExplanation from "./ScoreExplanation";
import ImportProduct from "./ImportProduct";
import React, { useState, useRef, useEffect } from "react";
import { compareProducts } from "../services/api";
import { Scale, Trophy, Loader2, ChevronRight } from "lucide-react";

export default function Comparison({ productA, preferences = {} }) {
  const [productB, setProductB] = useState({
    name: "",
    price: "",
    rating: "",
    review_count: "",
    description: "",
    reviews: "",
  });

  const [comparisonResult, setComparisonResult] = useState(null);
  const { loading, error, run, cancel } = useRequest();
  const [showForm, setShowForm] = useState(false);
  const feedback = useRef(null);
  useEffect(() => { feedback.current?.focus(); }, [comparisonResult, error]);

  const winnerName = id => ({ A: productA.name, B: productB.name, TIE: "Tie" })[id];

  const handleChange = (e) => {
    setProductB({
      ...productB,
      [e.target.name]: e.target.value,
    });
  };

  const handleCompare = async (e) => {
    e.preventDefault();
    await run(signal => compareProducts(
        {
          ...productA,
          ...preferences,
          reference_price: undefined,
          price: Number(productA.price),
          rating: Number(productA.rating),
          review_count: Number(productA.review_count),
        },
        {
          ...productB,
          ...preferences,
          reference_price: undefined,
          price: Number(productB.price),
          rating: Number(productB.rating),
          review_count: Number(productB.review_count),
        }, signal), setComparisonResult);
  };

  return (
    <div className="card comparison-section">
      <div className="section-header-flex">
        <div className="section-title">
          <Scale size={24} className="icon-blue" />
          <div>
            <h3>Product Comparison</h3>
            <p>Compare {productA.name} against an alternative product side-by-side</p>
          </div>
        </div>
        {!showForm && !comparisonResult && (
          <button onClick={() => setShowForm(true)} className="btn-secondary">
            Compare with another product <ChevronRight size={16} />
          </button>
        )}
      </div>

      {showForm && !comparisonResult && (
        <div>
        <ImportProduct usage={preferences?.usage} onApply={setProductB} disabled={loading} />
        <form className="comparison-form" onSubmit={handleCompare}>
          <h4>Enter Second Product Details</h4>
          <div className="form-grid">
            <div className="field full">
              <label htmlFor="alternative-name">Alternative Product Name</label>
              <input
                type="text"
                maxLength={200} id="alternative-name" name="name"
                placeholder="e.g. HP Pavilion 15"
                value={productB.name}
                disabled={loading} onChange={handleChange}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="alternative-price">Price (₹)</label>
              <input
                type="number"
                min="0.01" step="0.01" id="alternative-price" name="price"
                placeholder="49990"
                value={productB.price}
                disabled={loading} onChange={handleChange}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="alternative-rating">Rating (out of 5)</label>
              <input
                type="number"
                step="0.1"
                max="5"
                min="0" id="alternative-rating" name="rating"
                placeholder="4.0"
                value={productB.rating}
                disabled={loading} onChange={handleChange}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="alternative-review_count">Review Count</label>
              <input
                type="number"
                min="0" id="alternative-review_count" name="review_count"
                placeholder="8900"
                value={productB.review_count}
                disabled={loading} onChange={handleChange}
                required
              />
            </div>
            <div className="field full">
              <label htmlFor="alternative-description">Description & Specs</label>
              <textarea
                maxLength={5000} id="alternative-description" name="description"
                rows="2"
                placeholder="Key specs of the second product..."
                value={productB.description}
                disabled={loading} onChange={handleChange}
                required
              />
            </div>
            <div className="field full">
              <label htmlFor="alternative-reviews">Customer Reviews (Optional)</label>
              <textarea
                maxLength={15000} id="alternative-reviews" name="reviews"
                rows="2"
                placeholder="Review highlights..."
                value={productB.reviews}
                disabled={loading} onChange={handleChange}
              />
            </div>
          </div>

          {error && <div ref={feedback} tabIndex={-1} role="alert" className="error-box">{error}</div>}

          <div className="form-actions">
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 size={18} className="spinner" /> Comparing with Gemini...
                </>
              ) : (
                "Run Comparison"
              )}
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => { cancel(); setShowForm(false); }}
            >
              Cancel
            </button>
          </div>
        </form>
        </div>
      )}

      {comparisonResult && (
        <div className="comparison-results">
          <div className="winner-banner">
            <Trophy size={28} color="#eab308" />
            <div>
              <span className="winner-label">{comparisonResult.winner === "TIE" ? "COMPARISON RESULT" : "OVERALL WINNER"}</span>
              <h3 ref={feedback} tabIndex={-1} className="winner-name">{winnerName(comparisonResult.winner)}</h3>
            </div>
          </div>

          <div className="scores-comparison">
            <div className="score-box">
              <span>{productA.name}</span>
              <strong>{comparisonResult.product_a_score}/100</strong>
            </div>
            <div className="vs-badge">VS</div>
            <div className="score-box">
              <span>{productB.name}</span>
              <strong>{comparisonResult.product_b_score}/100</strong>
            </div>
          </div>

          {comparisonResult.best_for && (
            <div className="best-for-grid">
              <div className="best-for-card">
                <strong>{productA.name} · Study use</strong>
                <p>{comparisonResult.best_for.product_a}</p>
              </div>
              <div className="best-for-card">
                <strong>{productB.name} · Study use</strong>
                <p>{comparisonResult.best_for.product_b}</p>
              </div>
            </div>
          )}

          {comparisonResult.comparison && (
            <div className="comparison-table-wrapper">
              <table className="comparison-table">
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>{productA.name}</th>
                    <th>{productB.name}</th>
                    <th>Winner</th>
                  </tr>
                </thead>
                <tbody>
                  {comparisonResult.comparison.map((item, idx) => (
                    <tr key={idx}>
                      <td>
                        <strong>{item.category}</strong>
                      </td>
                      <td>{item.product_a}</td>
                      <td>{item.product_b}</td>
                      <td>
                        <span className="category-winner">{winnerName(item.winner)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="final-reason-box">
            <strong>Why these scores? </strong>{comparisonResult.final_reason}
          </div>
          <ScoreExplanation name={productA.name} data={comparisonResult.evidence_a} />
          <ScoreExplanation name={productB.name} data={comparisonResult.evidence_b} />

          <button
            className="btn-secondary btn-reset-comp"
            onClick={() => setComparisonResult(null)}
          >
            Compare with a different product
          </button>
        </div>
      )}
    </div>
  );
}
