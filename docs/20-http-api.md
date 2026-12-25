# 20 - HTTP API Reference

Every HTTP endpoint and scheduled job the shop runs, in one place. The site
itself is a static React app (Worker `dev-hom` / `prod-hom`, assets only);
everything under `/api/*` is a separate Worker attached by a route, which runs
before the site Worker. Code in `workers/`, config in the `wrangler*.toml`
files. Described as of the `dev` branch on Dec 25, 2026.

| Path | Worker (dev / production) | Config | Code |
|---|---|---|---|
| `/api/customer/*` | `customer-session-dev` / `customer-session-production` | `wrangler.customer-session.toml` | `workers/customer-session.ts` |
| `/api/enquiry` | `enquiry-dev` / `enquiry-production` | `wrangler.enquiry.toml` | `workers/enquiry.ts` |
| `/api/shopify/*` + daily 03:00 UTC cron | `shopify-automation-worker-dev` / `-production` | `wrangler.toml` | `workers/shopify-proxy.ts`, `webhook.ts`, `order-archive.ts` |
| daily 02:00 UTC cron, no route | `catalog-sync-worker` | `wrangler.catalog-sync.toml` | `workers/catalog-sync.ts` |
| inbound email only, no route | `e2e-mailbox-dev` (dev only) | `wrangler.e2e-mailbox.toml` | `workers/e2e-mailbox.ts` |

Dev routes are on `dev.houseofmornii.com`, production on `houseofmornii.com`.

---

## Customer sign-in: `/api/customer/*`

Customer Account API sign-in (OAuth with PKCE) done server-side, so Customer
tokens never reach the browser ([ADR 0002](adr/0002-customer-tokens-live-in-a-separate-worker.md)).
Each session lives in KV (`SESSIONS`) behind an opaque HttpOnly, Secure,
SameSite=Lax cookie.

| Method and path | Does | Responses |
|---|---|---|
| `GET /api/customer/sign-in?return_to=/path&login_hint=email` | Starts Shopify's hosted sign-in. `return_to` must be a path on this site | `302` to Shopify, with a short-lived sign-in cookie |
| `GET /api/customer/callback` | Shopify returns here; swaps the code for tokens and makes the session | `302` to `return_to` with the session cookie; `400 {"error":"Unknown or expired sign-in. Start again."}`, `400` with Shopify's error, `400 {"error":"Nonce mismatch"}` |
| `GET /api/customer/session` | Who is signed in | `200 {"signedIn":true,"customer":{"id","name","email"}}`; `401 {"signedIn":false}`; `502 {"error":"Upstream error"}` |
| `POST /api/customer/graphql` | Passes a Customer Account API GraphQL request through with the session's token. Same origin only, JSON body | Shopify's response; `403 {"error":"Forbidden"}` from another origin; `415 {"error":"Send JSON"}`; `401 {"signedIn":false}` |
| `POST /api/customer/sign-out` | Ends the session and Shopify's sign-in. Same origin only | `303` to Shopify's logout, then home; `403` from another origin |
| anything else | | `404 {"error":"Not found"}` |

Errors are logged as a status or error name only, never tokens or bodies.
Config: vars `SHOP_ID`, `CLIENT_ID`, `APP_ORIGIN`, `API_VERSION`; KV
`SESSIONS`. Production's `CLIENT_ID` is `SET_ME` until the launch-day cutover
([12 - Deployment & Operations](12-deployment-operations.md#customer-account-api-cutover-launch-day)).

## Enquiries: `POST /api/enquiry`

The Product page enquiry and the Contact page's "Book a styling" form. Full
detail in [17 - Enquiries](17-enquiries.md).

Request: `Content-Type: application/json`, `Origin` equal to `APP_ORIGIN`.

```json
{
  "kind": "product | styling",
  "name": "…", "email": "…", "phone": "optional", "message": "…",
  "product": { "title": "…", "url": "/products/…", "variant": "optional" },
  "turnstileToken": "…"
}
```

| Response | When |
|---|---|
| `200 {"ok":true}` | sent |
| `200 {"ok":true,"dryRun":true}` | every check passed and nothing was sent (only with header `X-Enquiry-Dry-Run` matching `ENQUIRY_DRY_RUN_TOKEN`, which production never sets) |
| `400 {"error":"invalid","fields":{…}}` | a field failed, with a shopper-facing message per field |
| `403 {"error":"forbidden"}` | wrong origin or failed Turnstile |
| `405 {"error":"method_not_allowed"}` | not a POST |
| `429 {"error":"rate_limited"}` | more than 5 from one IP in 10 minutes (counted in KV `RATE`) |
| `502 {"error":"send_failed"}` | the email couldn't be sent |

Each request logs one JSON line: `{"worker":"enquiry","outcome":…,"kind":…}`.
Secrets: `TURNSTILE_SECRET_KEY`, `ENQUIRY_DRY_RUN_TOKEN` (dev only). Mail goes
through the `EMAIL` send_email binding to `ENQUIRY_TO`.

## Shopify webhooks and backups: `/api/shopify/*`

Detail in [08 - Shopify Automation Worker](08-shopify-automation-worker.md).

### `POST /api/shopify/webhook`

Header `X-Shopify-Hmac-Sha256` is checked against `SHOPIFY_WEBHOOK_SECRET`
(or `SHOPIFY_CLIENT_SECRET` for app webhooks) with a constant-time compare.

| Response | When |
|---|---|
| `200 {"ok":true}` | valid signature (also for a body that doesn't parse, so Shopify doesn't retry) |
| `401` | missing or wrong signature |
| `404 {"error":"Not found"}` | not a POST, or any other path under `/api/shopify/` |

Topics handled: `orders/create`, `inventory_levels/update`.

### Daily cron, 03:00 UTC

Snapshots products and collections to R2 (`SHOPIFY_BACKUPS`), updates the
order archive (`orders/archive/YYYY-MM.json`) and the accounting CSVs
(`reports/accounting/YYYY-MM-orders.csv`, `…-line-items.csv`), prunes old
snapshots, and records the result in KV (`BACKUP_INDEX`, key
`latest-backup`). Every failure is emailed to `ALERT_TO`.

Secrets: `SHOPIFY_CLIENT_ID` + `SHOPIFY_CLIENT_SECRET`, or
`SHOPIFY_ADMIN_ACCESS_TOKEN`; optional `SHOPIFY_WEBHOOK_SECRET`. Var:
`SHOPIFY_STORE_DOMAIN`.

## Catalogue sync: cron only

Nightly at 02:00 UTC, copies products and collections from the production
store to the dev store through the Admin API, matched by handle so a rerun
updates instead of duplicating. Orders and customers are never copied. Images
point at production's CDN. Secrets: `PROD_CLIENT_ID` + `PROD_CLIENT_SECRET`
(or `PROD_ADMIN_ACCESS_TOKEN`) and the same with `DEV_`.

## Test mailbox: email only (dev)

Email Routing delivers mail for the test Customer's address to this Worker.
It keeps only Shopify's 6-digit sign-in code, in KV `CODES` for 10 minutes,
so `npm run e2e:session` can renew the saved test session. Mail for any other
address is refused. It has no HTTP route.
