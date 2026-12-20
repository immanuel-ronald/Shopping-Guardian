export function resolveApiUrl(value, dev) {
  const url = value?.trim().replace(/\/+$/, "") || (dev ? "http://127.0.0.1:8080" : "/api");
  if (/^\/(?!\/)[\w/-]+$/.test(url)) return url;
  const parsed = new URL(url);
  if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password ||
      parsed.search || parsed.hash || (!dev && (parsed.protocol !== "https:" ||
      /(^|\.)localhost\.?$|^127\.|^0\.0\.0\.0$|^\[::1\]$/i.test(parsed.hostname)))) {
    throw new Error("Invalid VITE_API_URL");
  }
  return url;
}
