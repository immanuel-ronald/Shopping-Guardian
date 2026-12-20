import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { resolveApiUrl } from "./src/services/url.js";

export default defineConfig(({ command, mode }) => {
  if (command === "build") resolveApiUrl(loadEnv(mode, ".").VITE_API_URL, false);
  return { plugins: [react()], test: { include: ["src/**/*.test.{js,jsx}"] } };
});
