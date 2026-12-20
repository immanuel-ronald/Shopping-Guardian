import { resolveApiUrl } from './url.js';
import { validResult } from "./results.js";
export { resolveApiUrl };
const base = resolveApiUrl(import.meta.env.VITE_API_URL, import.meta.env.DEV);

async function post(path, data, signal) {
  const timeout = AbortSignal.timeout(50000);
  let response;
  try {
    response = await fetch(base + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      body: JSON.stringify(data),
    });
  } catch {
    throw new Error(timeout.aborted ? "Request timed out. Please try again." :
      "Unable to reach Shopping Guardian. Check your connection and retry.");
  }
  const id = response.headers.get("X-Request-ID");
  const reference = /^[a-f0-9]{32}$/.test(id) ? " Request ID " + id : "";
  if (path === "/listing" && response.ok) {
    const data = await response.json().catch(() => null);
    if (validResult("/analyze", data?.analysis) && typeof data?.listing?.name === "string" &&
        /^https:\/\/[a-z0-9.-]+\//i.test(data.listing.url)) return data;
    throw new Error("Incomplete listing analysis." + reference);
  }
  if (path === "/listing" && [404, 422, 502, 504].includes(response.status)) {
    throw new Error("Could not complete analysis. Try Preview, paste the listing below or enter details manually." + reference);
  }
  if (path === "/import") {
    if (response.status === 422) throw new Error("Use a public HTTPS product link without login details or a custom port.");
    if (response.status === 404) throw new Error("Product or variant not found. Check the link.");
    if (response.status !== 429) {
      const item = response.ok ? await response.json().catch(() => null) : null;
      if (typeof item?.name === "string" && typeof item.description === "string" &&
          typeof item.variant === "string" && typeof item.store === "string" &&
          (item.price === null || (Number.isFinite(item.price) && item.price > 0)) &&
          (item.available === null || typeof item.available === "boolean") &&
          /^https:\/\/[a-z0-9.-]+\//i.test(item.url)) return item;
      throw new Error("This store could not be read. Paste the listing or reviews, or enter details manually." + reference);
    }
  }
  if (response.ok) {
    const result = await response.json().catch(() => null);
    if (timeout.aborted) throw new Error("Request timed out. Please try again.");
    if (path === "/reviews" && Array.isArray(result?.findings) && result.findings.length <= 6 &&
        result.findings.every(f => ["benefit", "concern"].includes(f?.kind) && f.source === "reviews" &&
          typeof f.quote === "string" && typeof f.explanation === "string")) return result;
    if (!validResult(path, result)) {
      throw new Error("The result was incomplete. Please try again." + reference);
    }
    return result;
  }
  if (response.status === 422) {
    const body = await response.json().catch(() => null);
    const labels = new Map(Object.entries({
      name: "product name", price: "price", reference_price: "comparable price",
      description: "description", reviews: "reviews", rating: "rating", review_count: "review count",
    }));
    const fields = Array.isArray(body?.fields) ? body.fields
      .filter(key => typeof key === "string")
      .map(key => labels.get(key.split(".").pop())).filter(Boolean) : [];
    if (fields.length) throw new Error("Check the " + fields.join(", ") + " and try again.");
  }
  const wait = Number(response.headers.get("Retry-After"));
  const messages = {
    413: "Please shorten the description or reviews.",
    422: "Check the product details, price, rating and review count.",
    429: wait > 0 ? `Request limit reached. Retry in ${wait} seconds.` : "Too many requests. Please wait.",
    502: "The AI returned an incomplete result. Please try again.",
    500: "Something went wrong on the server. Please try again.",
    503: wait > 0 ? `Service temporarily unavailable. Retry in ${wait} seconds.` :
      "Service temporarily unavailable. Please try later.",
    504: "The AI request timed out. Please try again.",
  };
  throw new Error((messages[response.status] || "Request failed. Please try again.") +
    (response.status >= 500 ? reference : ""));
}

export const analyzeText = (reviews, usage, signal) => post("/reviews", { reviews, usage: usage || undefined }, signal);
export const analyzeLink = (url, usage, budget, signal) =>
  post("/listing", { url, usage: usage || undefined, budget: budget ? Number(budget) : undefined }, signal);
export const analyzeProduct = (product, signal) => post("/analyze", product, signal);
export const importProduct = (url, signal) => post("/import", { url }, signal);
export const compareProducts = (a, b, signal) =>
  post("/compare", { product_a: a, product_b: b }, signal);
