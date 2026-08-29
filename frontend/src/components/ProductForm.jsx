import React from "react";
import { Search, Loader2 } from "lucide-react";

export default function ProductForm({ product, onChange, onSubmit, loading }) {
  return (
    <form className="card form-card" onSubmit={onSubmit}>
      <div className="form-header">
        <h2>Analyze Product</h2>
        <p>Enter product details or copy-paste listing specs & reviews</p>
      </div>

      <div className="form-grid">
        <div className="field full">
          <label htmlFor="name">Product Name</label>
          <input
            type="text"
            id="name"
            name="name"
            placeholder="e.g. ASUS Vivobook 15"
            value={product.name}
            onChange={onChange}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="price">Price (₹)</label>
          <input
            type="number"
            id="price"
            name="price"
            placeholder="54990"
            value={product.price}
            onChange={onChange}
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
            onChange={onChange}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="review_count">Number of Reviews</label>
          <input
            type="number"
            id="review_count"
            name="review_count"
            placeholder="12431"
            value={product.review_count}
            onChange={onChange}
            required
          />
        </div>

        <div className="field full">
          <label htmlFor="description">Product Description / Key Features</label>
          <textarea
            id="description"
            name="description"
            rows="3"
            placeholder="e.g. 15.6 inch laptop with Intel Core i5 processor, 16GB RAM and 512GB SSD..."
            value={product.description}
            onChange={onChange}
            required
          />
        </div>

        <div className="field full">
          <label htmlFor="reviews">Customer Reviews Snippets (Optional)</label>
          <textarea
            id="reviews"
            name="reviews"
            rows="3"
            placeholder="e.g. Good performance for college work. Battery is decent. Display could be brighter..."
            value={product.reviews}
            onChange={onChange}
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
  );
}
