import React, { useState } from "react";
import Header from "./components/Header";
import ProductForm from "./components/ProductForm";
import AnalysisResults from "./components/AnalysisResults";
import Comparison from "./components/Comparison";
import { analyzeProduct } from "./services/api";

function App() {
  const [product, setProduct] = useState({
    name: "",
    price: "",
    rating: "",
    review_count: "",
    description: "",
    reviews: "",
  });

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (e) => {
    setProduct({
      ...product,
      [e.target.name]: e.target.value,
    });
  };

  const handleAnalyze = async (e) => {
    e.preventDefault();

    setLoading(true);
    setError("");
    setResult(null);

    try {
      const data = await analyzeProduct({
        ...product,
        price: Number(product.price),
        rating: Number(product.rating),
        review_count: Number(product.review_count),
      });

      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setResult(null);
    setError("");
    setProduct({
      name: "",
      price: "",
      rating: "",
      review_count: "",
      description: "",
      reviews: "",
    });
  };

  return (
    <div className="app">
      <Header />

      <main className="main-content">
        {!result ? (
          <div className="hero-section">
            <div className="hero-text">
              <h1>Don't just buy. Know what you're buying.</h1>
              <p>
                Shopping Guardian analyzes ratings, specs, and reviews using Google Gemini to help students make smart buying decisions.
              </p>
            </div>
            {error && <div className="error-banner">{error}</div>}
            <ProductForm
              product={product}
              onChange={handleChange}
              onSubmit={handleAnalyze}
              loading={loading}
            />
          </div>
        ) : (
          <div className="dashboard-section">
            {error && <div className="error-banner">{error}</div>}
            <AnalysisResults product={product} result={result} onReset={reset} />
            <Comparison productA={product} />
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
