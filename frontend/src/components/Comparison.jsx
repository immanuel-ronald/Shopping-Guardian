import React, { useState } from "react";
import { compareProducts } from "../services/api";
import { Scale, Trophy, Loader2, ChevronRight } from "lucide-react";

export default function Comparison({ productA }) {
  const [productB, setProductB] = useState({
    name: "",
    price: "",
    rating: "",
    review_count: "",
    description: "",
    reviews: "",
  });

  const [comparisonResult, setComparisonResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);

  const handleChange = (e) => {
    setProductB({
      ...productB,
      [e.target.name]: e.target.value,
    });
  };

  const handleCompare = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setComparisonResult(null);

    try {
      const data = await compareProducts(
        {
          ...productA,
          price: Number(productA.price),
          rating: Number(productA.rating),
          review_count: Number(productA.review_count),
        },
        {
          ...productB,
          price: Number(productB.price),
          rating: Number(productB.rating),
          review_count: Number(productB.review_count),
        }
      );
      setComparisonResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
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
        <form className="comparison-form" onSubmit={handleCompare}>
          <h4>Enter Second Product Details</h4>
          <div className="form-grid">
            <div className="field full">
              <label>Alternative Product Name</label>
              <input
                type="text"
                name="name"
                placeholder="e.g. HP Pavilion 15"
                value={productB.name}
                onChange={handleChange}
                required
              />
            </div>
            <div className="field">
              <label>Price (₹)</label>
              <input
                type="number"
                name="price"
                placeholder="49990"
                value={productB.price}
                onChange={handleChange}
                required
              />
            </div>
            <div className="field">
              <label>Rating (out of 5)</label>
              <input
                type="number"
                step="0.1"
                max="5"
                name="rating"
                placeholder="4.0"
                value={productB.rating}
                onChange={handleChange}
                required
              />
            </div>
            <div className="field">
              <label>Review Count</label>
              <input
                type="number"
                name="review_count"
                placeholder="8900"
                value={productB.review_count}
                onChange={handleChange}
                required
              />
            </div>
            <div className="field full">
              <label>Description & Specs</label>
              <textarea
                name="description"
                rows="2"
                placeholder="Key specs of the second product..."
                value={productB.description}
                onChange={handleChange}
                required
              />
            </div>
            <div className="field full">
              <label>Customer Reviews (Optional)</label>
              <textarea
                name="reviews"
                rows="2"
                placeholder="Review highlights..."
                value={productB.reviews}
                onChange={handleChange}
              />
            </div>
          </div>

          {error && <div className="error-box">{error}</div>}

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
              onClick={() => setShowForm(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {comparisonResult && (
        <div className="comparison-results">
          <div className="winner-banner">
            <Trophy size={28} color="#eab308" />
            <div>
              <span className="winner-label">OVERALL WINNER</span>
              <h3 className="winner-name">{comparisonResult.winner}</h3>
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
                <strong>Best for {productA.name}:</strong>
                <p>{comparisonResult.best_for.product_a}</p>
              </div>
              <div className="best-for-card">
                <strong>Best for {productB.name}:</strong>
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
                        <span className="category-winner">{item.winner}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="final-reason-box">
            <strong>Gemini Reasoning:</strong> {comparisonResult.final_reason}
          </div>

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
