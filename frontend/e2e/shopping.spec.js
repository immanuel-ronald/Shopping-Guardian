import { test, expect } from "@playwright/test";
import process from "node:process";
import { analysis, comparison } from "./fixtures.js";

const live = process.env.SG_LIVE === "1";
const lamp = { name: "Desk lamp", price: "700", rating: "4.6", review_count: "150",
  reference_price: "850", description: "Adjustable neck and three brightness levels.",
  reviews: "Easy to position for reading." };
const alternative = { name: "Travel lamp", price: "850", rating: "4.1", review_count: "50",
  description: "Compact folding design with USB charging.", reviews: "The hinge feels loose." };

async function fill(page, product) {
  for (const [name, value] of Object.entries(product)) {
    await page.locator(`form [name="${name}"]`).fill(value);
  }
}

async function fits(page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

test.beforeEach(async ({ page }) => {
  if (!live) {
    await page.route("**/api/**", route => route.fulfill({
      json: route.request().url().endsWith("/compare") ? comparison : analysis,
    }));
  }
  await page.goto("/");
});

test("preview a listing and share preferences between products", async ({ page }) => {
  test.skip(live);
  const url = "https://www.gonoise.com/products/watch";
  await page.route("**/api/import", route => route.fulfill({ json: {
    url, name: "Smart watch", price: 999, description: "LED display",
    store: "Noise", available: true, variant: "Blue",
  } }));
  await fill(page, lamp);
  await page.locator("#budget").fill("850");
  await page.locator("#usage").selectOption("Travel");
  await page.getByLabel(/Import a product/).fill(url);
  await page.getByRole("button", { name: "Preview" }).click();
  await expect(page.getByText(/Smart watch ·/)).toBeVisible();
  await expect(page.locator("#name")).toHaveValue("Desk lamp");
  await page.getByText("Use these details").click();
  await expect(page.locator("#name")).toHaveValue("Smart watch");
  await expect(page.locator("#rating")).toHaveValue("");
  await expect(page.locator("#reference_price")).toHaveValue("");
  await page.locator("#rating").fill("4.2");
  await page.locator("#review_count").fill("30");
  await fits(page);
  const submitted = page.waitForRequest("**/api/analyze");
  await page.getByRole("button", { name: "Analyze Product" }).click();
  expect((await submitted).postDataJSON()).toMatchObject({ usage: "Travel", budget: 850, price: 999 });
  await page.getByText(/Compare with another/).click();
  await fill(page, alternative);
  const compared = page.waitForRequest("**/api/compare");
  await page.getByText("Run Comparison").click();
  const pair = (await compared).postDataJSON();
  for (const item of Object.values(pair)) expect(item).toMatchObject({ usage: "Travel", budget: 850 });
});

test("shopping walkthrough", async ({ page }, info) => {
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const button = name => page.getByRole("button", { name });
  const capture = async name => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: info.outputPath(name + ".png"), fullPage: true });
  };
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await button("Analyze Product").click();
  await expect(page.locator("#name:invalid")).toHaveCount(1);
  await fill(page, lamp);
  await fits(page);
  await capture("form");
  await button("Analyze Product").click();
  await expect(page.getByText("Why this verdict?")).toBeVisible();
  await expect(page.locator(".score-card")).toHaveCount(3);
  await page.getByText(/How the score/).first().click();
  await page.getByText(/Sources for AI/).first().click();
  await expect(page.locator(".finding blockquote").first()).toBeVisible();
  await fits(page);
  await capture("analysis");
  await button(/Compare with another/).click();
  await fill(page, alternative);
  await button("Cancel").click();
  await expect(page.locator(".comparison-form")).toHaveCount(0);
  await button(/Compare with another/).click();
  await expect(page.getByLabel("Alternative Product Name")).toHaveValue(alternative.name);
  await button("Run Comparison").click();
  await expect(page.locator(".winner-name")).toHaveText(/Desk lamp|Travel lamp|Tie/);
  await expect(page.locator(".winner-name")).toBeFocused();
  await expect(page.locator(".comparison-table tbody tr").first()).toBeVisible();
  await expect(page.locator(".comparison-results .score-explanation")).toHaveCount(2);
  await page.locator(".comparison-results summary").first().click();
  await fits(page);
  await capture("comparison");
  await button(/Compare with a different/).click();
  await expect(page.locator(".comparison-form")).toBeVisible();
  await button("Analyze Another Product").click();
  await expect(page.locator("#name")).toHaveValue("");
  await expect(page.locator("#reference_price")).toHaveValue("");
  expect(errors).toEqual([]);
});

test("recovers from errors without losing data", async ({ page }) => {
  test.skip(live);
  await fill(page, lamp);
  for (const [status, expected] of [[422, /description/], [429, /12 seconds/],
    [500, /server/], [502, /incomplete/], [503, /unavailable/], [504, /timed out/], [200, /incomplete/]]) {
    await page.route("**/api/analyze", route => route.fulfill({
      status, headers: { "Retry-After": "12" }, json: { detail: "sensitive", fields: ["description"] },
    }), { times: 1 });
    await page.getByRole("button", { name: "Analyze Product" }).click();
    await expect(page.getByRole("alert")).toContainText(expected);
    await expect(page.getByRole("alert")).toBeFocused();
    await expect(page.getByRole("alert")).not.toContainText("sensitive");
    await expect(page.locator("#description")).toHaveValue(lamp.description);
  }
  await page.getByRole("button", { name: "Analyze Product" }).click();
  await page.getByText(/Compare with another/).click();
  await fill(page, alternative);
  await page.route("**/api/compare", route => route.abort(), { times: 1 });
  await page.getByText("Run Comparison").click();
  await expect(page.getByRole("alert")).toContainText("Unable to reach");
  await expect(page.getByLabel("Alternative Product Name")).toHaveValue(alternative.name);
  await page.getByText("Run Comparison").click();
  await expect(page.locator(".winner-name")).toHaveText(lamp.name);
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("analyze pasted reviews without manual data and refresh a saved price", async ({page}) => {
  test.skip(live);
  await page.route("**/api/reviews", route => route.fulfill({json:{findings:[
    {kind:"concern", source:"reviews", quote:"Gets hot", explanation:"May be uncomfortable."}
  ]}}));
  await page.getByLabel("Paste reviews or listing text").fill("Gets hot");
  await page.getByText("Analyze reviews", {exact:true}).click();
  await expect(page.getByText(/May be uncomfortable/)).toBeVisible();
  const url = "https://www.flipkart.com/item";
  let price = 900;
  await page.route("**/api/import", route => route.fulfill({json:{
    url, name:"Lamp", description:"Adjustable", price, available:null, variant:"Blue", store:"Flipkart"
  }}));
  await page.getByLabel(/Import a product/).fill(url);
  await page.getByText("Preview",{exact:true}).click();
  await page.getByText("Track price",{exact:true}).click();
  await expect(page.getByText(/First check/)).toBeVisible();
  await page.reload();
  price = 800;
  await page.getByText("Refresh price").click();
  await expect(page.getByText(/Down ₹100/)).toBeVisible();
  await fits(page);
  await page.getByText("Remove",{exact:true}).click();
  await expect(page.getByText("Refresh price")).toHaveCount(0);
});

test("blocked listing can still be analyzed and tracked manually", async ({page}) => {
  test.skip(live);
  await page.route("**/api/import", route => route.fulfill({status:502}));
  await page.getByLabel(/Import a product/).fill("https://www.flipkart.com/item");
  await page.getByText("Preview",{exact:true}).click();
  await page.getByLabel(/Paste the listing from/).fill("Lamp\nLED");
  await page.getByLabel(/Observed price/).fill("600");
  await page.getByText("Preview pasted listing").click();
  await expect(page.getByText("Analyze listing",{exact:true})).toBeVisible();
  await page.getByText("Track price",{exact:true}).click();
  await page.getByLabel(/New price/).fill("500");
  await page.getByText("Record price",{exact:true}).click();
  await expect(page.getByText(/Down ₹100/)).toBeVisible();
  await fits(page);
});

test("one click link analysis leaves manual fields intact", async ({page}) => {
  test.skip(live);
  await fill(page, lamp);
  const url = "https://www.amazon.in/dp/B07GQD4K6L";
  await page.route("**/api/listing", route => route.fulfill({json:{analysis, listing:{
    name:"Headphones", description:"Wired", price:349, available:true, variant:"Red", store:"Amazon", url
  }}}));
  await page.getByLabel(/Import a product/).fill(url);
  await page.getByText("Analyze link",{exact:true}).click();
  await expect(page.getByText("Why this verdict?")).toBeVisible();
  await expect(page.locator("#name")).toHaveValue("Desk lamp");
  await fits(page);
});
