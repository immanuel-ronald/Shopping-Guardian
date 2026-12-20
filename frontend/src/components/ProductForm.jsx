import React from "react";
import { Search, Loader2 } from "lucide-react";

import QuickAnalysis from "./QuickAnalysis";
import ImportProduct from "./ImportProduct";

export default function ProductForm({ product, onChange, onSubmit, loading, onApply, budget, usage, setBudget, setUsage }) {
  return (
    <div className="card form-card">
        <div className="field full preferences">
          <div className="field">
            <label htmlFor="budget">Maximum budget (₹, optional)</label>
            <input type="number" id="budget" form="manual" min="0.01" max="100000000" step="0.01" value={budget}
              disabled={loading} placeholder="Your spending limit" onChange={e => setBudget(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="usage">Intended use</label>
            <select id="usage" value={usage} disabled={loading} onChange={e => setUsage(e.target.value)}>
              <option value="">General student use</option>
              {["Study", "Programming", "Gaming", "Creative work", "Travel", "Online classes"].map(use =>
                <option key={use}>{use}</option>)}
            </select>
          </div>
        </div>
      <ImportProduct primary budget={budget} usage={usage} onApply={onApply} disabled={loading} />
      <QuickAnalysis usage={usage} disabled={loading} />
      <form id="manual" onSubmit={onSubmit}>
      <div className="form-header">
        <h2>Analyze Product</h2>
        <p>Manual entry · Complete these fields for scores and comparison</p>
      </div>

      <div className="form-grid">
        <div className="field full">
          <label htmlFor="name">Product Name</label>
          <input
            type="text"
            id="name"
            maxLength={200} name="name"
            placeholder="e.g. ASUS Vivobook 15"
            value={product.name}
            disabled={loading} onChange={onChange}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="price">Price (₹)</label>
          <input
            type="number"
            id="price"
            min="0.01" step="0.01" name="price"
            placeholder="54990"
            value={product.price}
            disabled={loading} onChange={onChange}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="rating">Rating (out of 5)</label>
          <input
            type="number"
            step="0.1"
            max="5"
            min="0"
            id="rating"
            name="rating"
            placeholder="4.2"
            value={product.rating}
            disabled={loading} onChange={onChange}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="review_count">Number of Reviews</label>
          <input
            type="number"
            id="review_count"
            min="0" name="review_count"
            placeholder="12431"
            value={product.review_count}
            disabled={loading} onChange={onChange}
            required
          />
        </div>

        <div className="field full">
          <label htmlFor="reference_price">Comparable product price (₹, optional)</label>
          <input id="reference_price" name="reference_price" type="number" min="0.01" step="0.01"
            value={product.reference_price ?? ""} disabled={loading} onChange={onChange}
            placeholder="Price of a similar item with comparable features" />
          <small>Leave blank if unknown. The price component will stay neutral.</small>
        </div>
        <div className="field full">
          <label htmlFor="description">Product Description / Key Features</label>
          <textarea
            id="description"
            maxLength={5000} name="description"
            rows="3"
            placeholder="e.g. 15.6 inch laptop with Intel Core i5 processor, 16GB RAM and 512GB SSD..."
            value={product.description}
            disabled={loading} onChange={onChange}
            required
          />
        </div>

        <div className="field full">
          <label htmlFor="reviews">Customer Reviews Snippets (Optional)</label>
          <textarea
            id="reviews"
            maxLength={15000} name="reviews"
            rows="3"
            placeholder="e.g. Good performance for college work. Battery is decent. Display could be brighter..."
            value={product.reviews}
            disabled={loading} onChange={onChange}
          />
        </div>
      </div>

      <button type="submit" className="btn-primary" disabled={loading}>
        {loading ? (
          <>
            <Loader2 size={18} className="spinner" />
            Analyzing with Gemini...
          </>
        ) : (
          <>
            <Search size={18} />
            Analyze Product
          </>
        )}
      </button>
      </form>
    </div>
  );
}
