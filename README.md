# Shopping Guardian

Students enter product details, INR prices and optional review excerpts to get a BUY, CONSIDER or AVOID recommendation, scores, trade-offs and a two-product comparison.

React 19 and Vite provide the browser UI. FastAPI validates requests with Pydantic and calls Google Gemini's generateContent REST API through asynchronous HTTPX. Nginx serves the production SPA and proxies /api to FastAPI. No account, database or background worker is required.

## Local setup

Use Python 3.13 and Node 22 or 24 with npm. In PowerShell from the repository root, run

```powershell
Set-Location backend
if (!(Test-Path .venv)) { py -3.13 -m venv .venv }
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
if (!(Test-Path .env)) { Copy-Item .env.example .env }
notepad .env
```

Set GEMINI_API_KEY in backend/.env. Keep it private. Development can start without a key but /ready and AI operations return 503. Run from backend so settings find that file.

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8080 --no-proxy-headers --no-access-log
```

In a second terminal at the repository root run

```powershell
Set-Location frontend
npm ci
npm run dev -- --port 5173 --strictPort
```

Open http://localhost:5173. API docs are at http://127.0.0.1:8080/docs. No frontend environment file is required. Use .env.development.local for development overrides only.

## Configuration

Process variables override backend/.env. Use comma-separated lists without JSON brackets.

| Variable | Default | Purpose |
| --- | --- | --- |
| APP_ENV | development | development, test or production. Production requires a key and explicit origins |
| GEMINI_API_KEY | empty | Server-only Google credential |
| GEMINI_MODEL | gemini-3.1-flash-lite | Primary model ID |
| GEMINI_FALLBACK_MODELS | gemini-2.5-flash,gemini-flash-latest | Ordered alternatives, empty disables |
| ALLOWED_ORIGINS | localhost and 127.0.0.1 on HTTP port 5173 in development | Exact scheme, host and optional port, no path or wildcard |
| AI_REQUEST_TIMEOUT | 40 | Total seconds including retries. Keep below browser (50s) and proxy (55s) or adjust both |
| AI_MAX_RETRIES | 2 | Additional attempts across all models, 0 through 5 |
| RATE_LIMIT_PER_MINUTE | 5 | Combined AI calls per IP in 60 seconds |
| RATE_LIMIT_PER_HOUR | 30 | Combined AI calls per IP in 3600 seconds |
| AI_MAX_CONCURRENCY | 4 | Simultaneous AI operations per process |
| MAX_REQUEST_BODY_SIZE | 262144 | Bytes per request, maximum 10 MiB |
| LOG_LEVEL | INFO | DEBUG, INFO, WARNING or ERROR |
| PORT | 8080 | Backend container port, fixed internally by Compose. Local Uvicorn uses --port |
| TRUSTED_PROXY_IPS | 127.0.0.1 in backend image | Uvicorn proxy allowlist. Compose restricts it to Nginx |
| VITE_API_URL | /api in production | Public build-time path or HTTPS backend URL. Development defaults to http://127.0.0.1:8080 |

Never put secrets in VITE variables. Localhost production URLs are rejected. Rebuild after changing the public API URL. Vite preview alone does not provide the production proxy.

## Budget, intended use and product links

Optionally set a maximum INR budget and choose Study, Programming, Gaming, Creative work, Travel or Online classes. Preferences persist when starting another analysis in the same page and reset on reload. The selected use focuses Gemini's evidence extraction. The backend applies the budget locally without sending it to Gemini. A price above the limit forces AVOID without changing the underlying quality scores. When comparing, only an affordable listing can win against an over-budget one. If neither fits, the API returns TIE with an explicit warning. A relative winner may still have drawbacks.

Both POST /analyze and the two products in POST /compare accept optional budget (positive number up to 100000000) and usage (one of the choices above). Both products must use the same preferences.

### Product links, reviews and price history

Paste a link and choose Analyze link for a full verdict, scores, budget fit and cited findings without filling the manual form. POST /listing takes url and optional budget and usage. It consumes an import and, on successful retrieval, an AI request. The response contains listing and analysis. Missing rating evidence or price benchmarks produce explicitly neutral signals. Listing claims are not independent reviews. Verify the current offer at checkout. Unavailable items are marked AVOID. When a direct Flipkart product page is unavailable, both Preview and Analyze link may use Gemini URL context with the canonical URL and product ID only. This fallback consumes an AI request and can return cached details. Verify extracted offers on the store.

POST /import accepts a JSON object with a url string. Use a public HTTPS product URL, including Amazon, Flipkart or other storefronts. Generic previews read public HTML, Product JSON-LD and social metadata. Only INR offers are eligible for price tracking. JavaScript-only pages, login requirements, anti-bot checks and regional differences can prevent extraction. If blocked, paste the listing or reviews instead. For manual price histories, paste the listing in the import panel and record the observed INR price. Later checks use Record price. No CAPTCHA bypass or paid API is used.

Only submit public links. The backend contacts the store with the URL including query parameters. No browser cookies are forwarded. Generic requests pin a public IPv4 address for each HTTPS hop with hostname verification, follow up to three redirects and limit HTML to 5 MB. Imports have separate rate limits. Direct boAt and Noise /products/ links use Shopify metadata with optional numeric variant selection.

Select Analyze listing for a text-only assessment of the preview, or paste up to 15,000 characters into the reviews section. POST /reviews accepts reviews and optional usage. Gemini returns up to six benefits or concerns with supporting quotes. Text-only analysis cannot verify authenticity or calculate a price-based verdict. Remove personal data before submitting.

Track price saves up to ten URLs, names, variants and 60 timestamped INR observations per item in browser local storage. Refresh price checks the current listing on demand. No background polling, notifications, account sync or server-side history. Remove deletes an entry. Clearing site data erases the watchlist.

Preview the name, INR price, variant and availability before applying. Applying clears previous ratings, reviews and benchmark. Check the live listing, edit any incomplete description and verify the imported rating and count or add missing values. Prices can change, vary by location or exclude shipping. If the store blocks requests or lacks usable data, enter details manually.

## Student v1 scoring

Gemini extracts up to six observations per product at temperature zero. Each includes a benefit or concern, its impact on study, a source and an excerpt. FastAPI checks the excerpt against that product's description or reviews after normalizing whitespace. Unsupported or duplicate excerpts produce a 502. The model cannot return a score, verdict or winner. Source matching checks text, not the truth of a listing or the quality of an interpretation. Excerpts can still be misleading, and model selections can vary.

The optional positive numeric reference_price is the INR price of a similar listing. Leave it out if unknown. In comparisons, each product uses the other price instead, so scores can change. Compare like products. Input order is normalized before generation and restored for presentation.

| Signal | Rule |
| --- | --- |
| Adjusted rating | (20 × rating × review count + 50 × 20) / (review count + 20). With no reviews this is 50. The 20 neutral observations dampen small samples. |
| Price | 50 + 100 × (1 − price / reference price). An item 10% cheaper scores 60. Missing benchmark scores 50. |
| Study utility | Start at 50, add 25 for any benefit and subtract 25 for any concern. Repetition adds no extra weight. |
| Value | 60% adjusted rating + 40% price |
| Risk | 100 − adjusted rating, plus 20 for any concern. Higher means more caution. |
| Student fit | 60% study utility + 40% value |
| Overall | 40% value + 35% student fit + 25% (100 − risk) |

Clamp each stage to 0–100 and round halves up. These are design heuristics without empirical calibration. The same inputs and validated observations produce the same arithmetic. Concerns affect both utility and risk, and all concerns have equal weight regardless of severity.

Coverage is Limited below 20 reviews or without findings, Partial when a price benchmark or review finding is missing, and Strong otherwise. This describes input coverage only. A BUY requires Strong coverage, overall at least 70, risk at most 35, a benefit and no concerns. AVOID requires 20 or more reviews and either risk at least 70 or overall below 40. Other cases get CONSIDER.

The API returns breakdown for analysis and evidence_a and evidence_b for comparisons, including factors, gaps and findings. The comparison table uses value, student fit and risk. A difference of three overall points or less is a tie. A relative lead does not imply either product deserves a BUY.

## Tests

From the root in PowerShell run

```powershell
Set-Location backend
.\.venv\Scripts\python.exe -m pytest -q
Set-Location ../frontend
npm test
npm run lint
npm run build
```

Default tests mock Gemini. For browser verification, keep the default production /api path and run the following from frontend after npm run build. On Windows the suite uses installed Microsoft Edge. On other platforms run npx playwright install chromium first. SG_BROWSER can select an installed Playwright channel.

```powershell
npm run test:e2e
```

This starts a Vite preview at 127.0.0.1:4173. Leave that port free. Playwright intercepts the API calls for the desktop (1366 × 900) and touch-emulated phone (390 × 844) projects. Use synthetic products. Screenshots in frontend/test-results/offline are ignored by Git and replaced by the next run.

### Live browser verification

Start the current Compose stack first and check /api/ready. From frontend in PowerShell run

```powershell
$env:SG_LIVE = "1"
try {
    npm run test:e2e -- --grep "shopping walkthrough"
} finally {
    Remove-Item Env:SG_LIVE
}
```

Live mode uses the Docker site on 127.0.0.1:8080. It submits two operations to Gemini with synthetic lamp details. Provider retries can consume additional quota. The desktop test saves form, analysis and comparison screenshots under frontend/test-results/live. Avoid committing screenshots containing product data.

### Walkthrough and expected behavior

1. Submit an empty form. The browser should flag the required product name.
2. Enter a desk lamp priced at ₹700 with a comparable price of ₹850. Submit and check the verdict and all three scores.
3. Expand calculation details and sources. Inspect the supporting excerpts. Scores may vary if model findings change.
4. Enter a second product, cancel and reopen. Confirm the draft survives.
5. Compare the two lamps. Check winner focus, the category table and both evidence panels. Open a breakdown.
6. Return to the comparison form, then reset the analysis. Confirm the product name and price benchmark are empty.
7. The offline recovery test also exercises 422, 429, 500, 502, 503, 504, malformed success data and a disconnected comparison request. Alerts should receive focus. Retrying should preserve input and clear the alert on success.

### Troubleshooting

| Symptom | How to investigate |
| --- | --- |
| 422 validation | Check the fields listed in the alert. The API returns known field paths such as product_b.rating without echoing values. |
| 429 or busy service | Wait for Retry-After. Shared client IPs share limits. |
| Incomplete result | Check for invalid JSON, stale frontend/backend versions, truncated output or unsupported source excerpts. Rebuild both images together when the response shape changes. |
| 500, 502, 503 or 504 | Record the request ID and match it to the backend JSON log. Check readiness, provider failure category and duration. Never paste credentials or reviews into incident reports. |
| Browser test cannot connect | Confirm the correct port, current build and test mode. The default suite requires a production build. Live mode requires running containers. |
| Readiness passes but generation fails | Readiness checks local configuration only. Confirm model access, quota and outbound connectivity. |


## HTTP API

Use application/json. Direct API routes are below. Prefix them with /api through Nginx.

| Method and path | Result |
| --- | --- |
| GET / | Service message |
| GET /health | 200 when running |
| GET /ready | 200 for local configuration or 503 for missing credentials. No upstream call |
| POST /analyze | ProductAnalysis with verdict, value_score, risk_score, student_score, summary, pros, cons, review_analysis and recommendation |
| POST /compare | Send product_a and product_b objects. Returns winner, product_a_score, product_b_score, best_for, comparison rows and final_reason. All winners are A, B or TIE |

Example analysis request

```json
{"name":"Lamp","price":700,"rating":4.2,"review_count":10,"description":"LED","reviews":"Bright enough to read"}
```

Name and description are required after trimming (200 and 5000 characters). Reviews are optional up to 15000 characters. Use a positive finite price, finite rating from 0 to 5 and nonnegative integer review_count. Numeric strings and unknown fields are rejected. Scores are integers from 0 through 100. Higher risk means more concern.

Errors use a detail string. Expect 413 for oversized bodies, 422 for invalid fields, 429 with Retry-After in seconds for local rate limits, 502 for invalid model answers, 503 for saturation, missing configuration, quota or provider failures and 504 for deadline expiry. A proxy can reject a request before the API. Include X-Request-ID when reporting an API error.

## Render deployment and monitoring

The root Dockerfile builds one non-root service with the Vite bundle and FastAPI on the platform PORT. Local Compose remains separate. Use the codex/phase-4-deployment branch and its render.yaml as a Render Blueprint. Alternatively create a Docker web service from that branch using the root Dockerfile. Select Free, disable auto-deploy, set the health check to /api/ready and use one instance. Use a workspace without a payment method and a Gemini project without billing. Stop if payment or a paid plan is required. Check [Render's free limits](https://render.com/docs/free) before activating. Inactive services can sleep and cold starts can delay the first request.

Set GEMINI_API_KEY only in the provider secret field. Render supplies RENDER_EXTERNAL_URL for the same-origin CORS policy. For custom domains set ALLOWED_ORIGINS explicitly. The blueprint sets AI_MAX_CONCURRENCY=2, AI_MAX_RETRIES=1 and AI_DAILY_ATTEMPTS=100. The rolling 24-hour cap includes retries and resets on restart or sleep. This is a process safeguard, not a billing guarantee. Forwarded headers are disabled, so clients behind one proxy can share rate limits.

Run `python ops/check.py https://your-service.onrender.com` from the repo root after each release. Exit 0 means the HTML, script, liveness and readiness checks passed. Exit 1 requires investigation. The probe never generates Gemini content. Keep probes on demand to allow free instances to sleep. For a local cloud container use `python ops/check.py http://127.0.0.1:18080` and set SG_PORT=18080 for the live browser suite.

Render checks /api/ready automatically once deployed. Verify notification preferences for failed deployments and unhealthy services. Inspect JSON application logs for status 5xx, slow=true (10 seconds or more), rate_limited=true and provider_failures. A daily_limit event indicates local exhaustion, quota indicates upstream rejection. Readiness does not detect those conditions. Check usage in both dashboards. If a release fails, restore the last verified commit and repeat the probe and browser smoke test. Suspend the service if key misuse is suspected and rotate the key before resuming.

## Docker and release

Set backend/.env as above and set ALLOWED_ORIGINS=http://localhost:8080 for local Compose or your exact HTTPS frontend origin for production. From the repository root run

```powershell
docker compose config --quiet
docker compose up -d --build
docker compose ps
Invoke-RestMethod http://localhost:8080/health
Invoke-RestMethod http://localhost:8080/api/ready
docker compose down
```

Run the last command only to stop the stack. Compose forces production mode, publishes only Nginx on 127.0.0.1:8080 and keeps the API internal on 8080. Both images run as non-root users. Backend readiness gates frontend startup. The frontend image expects the Compose backend DNS name. If the private subnet conflicts with your host, change the subnet, frontend address and trusted proxy IP together. Never use wildcard proxy trust. If adding a load balancer, configure real client IP handling for its exact addresses and verify separate clients receive independent limits.

### WSL and inspected networks

The verified local stack used Docker Engine in Ubuntu 22.04 on WSL 2 and standalone Compose. From the project root in PowerShell, reuse those images with

```powershell
wsl.exe -d Ubuntu-22.04 -u root -- docker-compose -p sgphase3 up -d --no-build
wsl.exe -d Ubuntu-22.04 -u root -- docker-compose -p sgphase3 ps
Invoke-RestMethod http://127.0.0.1:8080/api/ready
```

Wait for both services to become healthy. Keep the WSL distribution running while using the stack. Stop it with `wsl.exe -d Ubuntu-22.04 -u root -- docker-compose -p sgphase3 down`. Rebuild after source changes.

If your network inspects HTTPS, use your administrator-approved public CA for registry pulls. For PyPI downloads only, the backend dependency stage accepts an optional base64-encoded DER **public certificate**. Never pass a private key, access token or Gemini key as a build argument. From Linux, with the trusted public certificate in PEM format, run

```bash
export PIP_PUBLIC_CA_DER_BASE64="$(openssl x509 -in /path/to/approved-ca.pem -outform DER | base64 -w0)"
docker-compose -p sgphase3 build --build-arg PIP_PUBLIC_CA_DER_BASE64 backend
docker-compose -p sgphase3 build frontend
unset PIP_PUBLIC_CA_DER_BASE64
```

The certificate stays in the build stage. Do not disable TLS verification. An existing GEMINI_MODEL environment variable overrides the default. If migrating from the original slow primary, remove that override or set it to gemini-3.1-flash-lite. A successful model metadata request alone does not verify generation.

### Production checklist

- [ ] Inject a restricted API key at runtime, configure HTTPS and allowed origins, and verify the chosen model and quota.
- [ ] Run all tests, scan dependencies and images, build containers and verify both health checks and SPA reloads.
- [ ] Verify one real analysis and comparison through the proxy, timeout behavior, 429 and client IP attribution.
- [ ] Run one API worker and replica until shared limiting is available. Set provider-side quotas, monitor errors and review retention.
- [ ] Keep backend ports private, disable access logs containing query strings and check logs for accidental sensitive data.

## Security and limitations

The API limits body size, rejects unknown fields and separates serialized product data from system instructions. Gemini receives a JSON schema and every answer is validated independently. Prompt injection defenses reduce risk but cannot guarantee correct or unbiased recommendations. CORS controls browser access only. Anonymous callers can still spend quota across many IPs.

An in-memory sliding window counts validated AI attempts including failures. Busy requests return 503. Shared IPs share allowances. Restarts clear counters and workers or replicas have independent limits. Nginx overwrites forwarded client addresses. Quota, permission and malformed-answer errors are not retried. Recoverable transport and server errors use bounded exponential backoff with jitter. A timeout or browser cancellation cannot guarantee Google stops work already received.

## AI disclaimer and privacy

Recommendations are AI-assisted. Product details are user-provided unless explicitly stated otherwise. Shopping Guardian cannot independently verify review authenticity. Scores are decision-support indicators and do not guarantee objective measurements.

The browser sends submitted details and review text to the backend, which forwards them to Google Gemini for inference. Remove personal or sensitive data before submission. The app stores no purchase history or product database. In-process IP counters expire after an hour of inactivity as new requests arrive. Application logs include request IDs, route, status, duration and failure categories without product text or keys. Hosting infrastructure and Google may process or retain data under their own policies.

### Local reader for stores that limit cloud traffic

On Windows, after installing backend and frontend dependencies and building the frontend with the default same-origin API, run `.\Start-ShoppingGuardian.ps1` from the repository root. Open http://127.0.0.1:8765/ and choose Analyze link. Stop a foreground session with Ctrl+C. Only run one instance. The local reader contacts stores from this computer. It sends listing text to the hosted Shopping Guardian reviews endpoint for Gemini analysis. Manual analysis, pasted reviews and comparison also use the hosted API. No local key is needed. Network access, quota, regional availability and retailer restrictions still apply. Browser price histories are separate per origin.
