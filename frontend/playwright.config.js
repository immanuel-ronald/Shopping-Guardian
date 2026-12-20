import { defineConfig } from "@playwright/test";
import process from "node:process";

const live = process.env.SG_LIVE === "1";
const baseURL = live ? "http://127.0.0.1:" + (process.env.SG_PORT || "8080") : "http://127.0.0.1:4173";
export default defineConfig({
  testDir: "./e2e", workers: 1, timeout: live ? 130000 : 35000,
  outputDir: live ? "test-results/live" : "test-results/offline",
  expect: { timeout: live ? 55000 : 6000 },
  use: { baseURL, channel: process.env.SG_BROWSER || (process.platform === "win32" ? "msedge" : undefined),
    screenshot: "only-on-failure" },
  projects: [{ name: "desktop", use: { viewport: { width: 1366, height: 900 } } },
    ...live ? [] : [{ name: "phone", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } }]],
  webServer: live ? undefined : {
    command: "npm run preview -- --host 127.0.0.1 --port 4173 --strictPort",
    url: baseURL, reuseExistingServer: false,
  },
});
