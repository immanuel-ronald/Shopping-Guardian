// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import App from "./App";
import { analysis, comparison } from "../e2e/fixtures.js";
import Comparison from "./components/Comparison";
import ScoreExplanation from "./components/ScoreExplanation";
import { analyzeProduct, compareProducts, resolveApiUrl } from "./services/api";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("shows missing evidence, score math and source excerpts", () => {
  const data = { overall: 62, coverage: "Partial", gaps: ["Check another price."],
    factors: ["Value 60 = 60% rating + 40% price."],
    findings: [{ kind: "concern", source: "reviews", quote: "flickers", explanation: "May distract" }] };
  const view = render(<ScoreExplanation data={data} name="Lamp" />);
  expect(view.getByText(/Lamp · Partial/)).toBeTruthy();
  expect(view.getByText("Check another price.")).toBeTruthy();
  fireEvent.click(view.getByText(/calculated · 62/));
  expect(view.getByText(/60% rating/).closest("details").open).toBe(true);
  fireEvent.click(view.getByText(/Sources for AI/));
  expect(view.getByText(/flickers/).closest("details").open).toBe(true);
});

it("submits a numeric price benchmark and surfaces the returned verdict", async () => {
  const mock = vi.fn().mockResolvedValue(Response.json(analysis));
  vi.stubGlobal("fetch", mock);
  const view = render(<App />);
  fireEvent.change(view.getByLabelText(/Comparable product/), { target: { value: "900" } });
  fireEvent.submit(view.container.querySelector("form"));
  await view.findByText("Compare more evidence.");
  expect(JSON.parse(mock.mock.calls[0][1].body).reference_price).toBe(900);
  expect(view.getByText(/No specific benefit/)).toBeTruthy();
});

it("restricts production URLs", () => {
  expect(resolveApiUrl("", false)).toBe("/api");
  expect(resolveApiUrl("", true)).toBe("http://127.0.0.1:8080");
  expect(resolveApiUrl("https://shop.example/api/", false)).toBe("https://shop.example/api");
  for (const url of ["http://localhost:8000", "https://127.0.0.1", "//example.org"]) {
    expect(() => resolveApiUrl(url, false)).toThrow();
  }
});

it.each(["analyze", "compare"])("posts %s", async path => {
  const expected = path === "analyze" ? analysis : comparison;
  const mock = vi.fn().mockResolvedValue(Response.json(expected));
  vi.stubGlobal("fetch", mock);
  const a = { name: "a" }, b = { name: "b" };
  const result = await (path === "analyze" ? analyzeProduct(a) : compareProducts(a, b));
  expect(result).toEqual(expected);
  const [url, options] = mock.mock.calls[0];
  expect(url.endsWith("/" + path)).toBe(true);
  expect(JSON.parse(options.body)).toEqual(path === "analyze" ? a : { product_a: a, product_b: b });
});

it.each([[413, "shorten"], [422, "Check"], [429, "37 seconds"], [502, "incomplete"],
  [503, "unavailable"], [504, "timed out"]])("handles %i", async (status, message) => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("private", {
    status, headers: { "Retry-After": "37" },
  })));
  await expect(analyzeProduct({})).rejects.toThrow(message);
});

it("handles offline requests", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("private")));
  await expect(analyzeProduct({})).rejects.toThrow("Unable to reach");
});

it.each([null, {}, { ...analysis, value_score: -1 }, { ...analysis, pros: [null] },
  { ...analysis, breakdown: { ...analysis.breakdown, findings: [null] } }])
("rejects malformed success data %o", async data => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(data)));
  await expect(analyzeProduct({})).rejects.toThrow("incomplete");
});

it("rejects inconsistent comparison totals", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ ...comparison, product_a_score: 100 })));
  await expect(compareProducts({}, {})).rejects.toThrow("incomplete");
});

it("includes a safe request reference on server errors", async () => {
  const id = "a".repeat(32);
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("private", {
    status: 500, headers: { "X-Request-ID": id },
  })));
  await expect(analyzeProduct({})).rejects.toThrow("Request ID " + id);
});

it.each([true, false])("disables duplicate submissions and cancels (analysis %s)", async analysis => {
  const mock = vi.fn(() => new Promise(() => {}));
  vi.stubGlobal("fetch", mock);
  const view = render(analysis ? <App /> : <Comparison productA={{ name: "A" }} />);
  if (!analysis) fireEvent.click(view.getByText(/Compare with another/));
  const form = view.container.querySelector("form");
  fireEvent.submit(form);
  fireEvent.submit(form);
  await waitFor(() => expect(mock).toHaveBeenCalledTimes(1));
  expect(form.querySelector("button[type=submit]").disabled).toBe(true);
  if (analysis) view.unmount();
  else fireEvent.click(view.getByText("Cancel"));
  expect(mock.mock.calls[0][1].signal.aborted).toBe(true);
});
