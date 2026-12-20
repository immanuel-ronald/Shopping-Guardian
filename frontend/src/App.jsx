import useRequest from "./useRequest";
import React, { useState, useEffect, useRef } from "react";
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
  const [budget, setBudget] = useState("");
  const [usage, setUsage] = useState("");
  const preferences = { budget: budget ? Number(budget) : undefined, usage: usage || undefined };
  const { loading, error, run, cancel } = useRequest();
  const feedback = useRef(null);
  useEffect(() => { feedback.current?.focus(); }, [error, result]);
  const handleChange = (e) => {
    setProduct({
      ...product,
      [e.target.name]: e.target.value,
    });
  };

  const handleAnalyze = async (e) => {
    e.preventDefault();

    await run(signal => analyzeProduct({
        ...product,
        ...preferences,
        price: Number(product.price),
        reference_price: product.reference_price ? Number(product.reference_price) : undefined,
        rating: Number(product.rating),
        review_count: Number(product.review_count),
      }, signal), setResult);
  };

  const reset = () => {
    setResult(null);
    cancel();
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
            {error && <div ref={feedback} tabIndex={-1} role="alert" className="error-banner">{error}</div>}
            <ProductForm
              budget={budget} usage={usage} setBudget={setBudget} setUsage={setUsage}
              onApply={setProduct}
              product={product}
              onChange={handleChange}
              onSubmit={handleAnalyze}
              loading={loading}
            />
          </div>
        ) : (
          <div ref={feedback} tabIndex={-1} className="dashboard-section">
            <AnalysisResults product={product} result={result} onReset={reset} />
            <Comparison productA={product} preferences={preferences} />
          </div>
        )}
        <p className="review-text">
          Product details and reviews go to Google Gemini. Remove personal information first.
          AI scores are estimates based on your inputs. Verify important claims before buying.
        </p>
      </main>
    </div>
  );
}

export default App;
