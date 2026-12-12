# 19 — Roadmap and Open Items

**Last updated:** 2026-12-12 (second session)

Work that is known but not done, so it is not lost between sessions. The Plane
project is the primary tracker; copy items there when Plane is reachable and keep
this list in step.

Items are grouped by when they matter. "Before launch" items block the first
production deploy; "after full functionality" items wait until the storefront's
features are locked down.

---

## Before launch

| Item | Why | Notes |
|---|---|---|
| Set the production Customer Account API `CLIENT_ID` | `wrangler.customer-session.toml` has `CLIENT_ID = "SET_ME"` for production, so Customer sign-in fails on houseofmornii.com | From Shopify Admin → Settings → Customer accounts (Headless) for the production store |
| Set up the E2E mailbox, then refresh the saved Customer session | Sessions expire 30 days after the last token refresh; the dev runs of 2026-12-12 failed their signed-in journeys because of it, and production deploys need a green dev run | Mailbox Worker, KV and routing rule are done. Left: change the dev test Customer's email to `hom-e2e@notify.houseofmornii.com`, then `npm run e2e:session -- --github` from your own machine |
| Publish store policies in Shopify | The policy pages and footer read them from Shopify | Shopify Admin → Settings → Policies |
| Make `contact@houseofmornii.com` receive mail, and let the enquiry Worker send to it | The apex MX is a Microsoft 365 placeholder (`ms54512463.msv1.invalid`) and Cloudflare reports Email Routing "misconfigured"; production enquiries go to contact@. Separately, a `send_email` binding can only send to a **verified Email Routing destination address**, and contact@ is not one (the account's only verified destination is the developer's address), so production enquiries would fail with a send error even once contact@ has a mailbox | Finish Microsoft 365 setup (or route contact@ through Email Routing), then add contact@ under Email Routing → Destination addresses and click the verification link it receives. Alternative: onboard `notify.houseofmornii.com` as an Email Sending domain (Workers Paid), which lifts the verified-address limit. Check the first production deploy of `enquiry-production`: wrangler may refuse a binding to an unverified address |
| Production Admin API app for the backup Worker | The nightly backup and order archive need Admin API credentials; Shopify no longer issues permanent tokens to new apps | In the Dev Dashboard, in the organization that owns the production store, create an app with `read_products`, `read_orders` (and `read_all_orders`), install it on the store, then add its client ID and secret to the GitHub environment `production` as `SHOPIFY_ADMIN_CLIENT_ID` and `SHOPIFY_ADMIN_CLIENT_SECRET`. See [08 — Credentials](./08-shopify-automation-worker.md#credentials) |
| Delete the stray `shopify-automation-worker` Worker | Left over from the old wrangler-action `secrets:` bug: a Worker with no env suffix that holds copies of `TURNSTILE_SECRET_KEY` and `ENQUIRY_DRY_RUN_TOKEN` and serves nothing | Cloudflare dashboard → Workers → `shopify-automation-worker` → Delete (not `-dev` or `-production`) |
| Set analytics IDs and contact email | `VITE_GA4_MEASUREMENT_ID`, `VITE_META_PIXEL_ID`, `VITE_CONTACT_EMAIL` | The CSP already allows GA4 and Meta Pixel |

## Soon after launch

| Item | Why | Notes |
|---|---|---|
| Enable `read_all_orders` on the Admin API app | Without it the order archive cannot see orders older than 60 days, so late refunds on old orders are missed and history before the first run is not back-filled | See [08](./08-shopify-automation-worker.md#2-order-archive-and-accounting-export-workersorder-archivets) |
| Production credentials for the catalog sync | The nightly prod→dev catalog sync (`catalog-sync-worker`) has its dev credentials from `deploy.yml` but no production ones, so it does nothing | `wrangler secret put PROD_CLIENT_ID` and `PROD_CLIENT_SECRET --config wrangler.catalog-sync.toml`, from a read-only app in the production store's organization (can be the backup app) |
| Error monitoring | Browser errors are only logged to the console (`src/lib/logger.ts`); nobody sees production crashes | Sentry has a free tier; Cloudflare Workers Logs covers the Workers |
| Webhook notifications | `notify()` in `workers/webhook.ts` is a stub | Decide what should notify whom (new order, low stock) |
| Restrict R2 access | The backup bucket holds order data with customer ids and shipping regions | Checked 2026-12-12: both buckets have the `r2.dev` URL off, no custom domain and no CORS rules. Left: review which API tokens can read R2 |

## After full functionality is locked down

### Automated reports from the order archive

The nightly Worker already writes monthly CSVs to
`reports/accounting/` (one row per order, one per line item). Build reports on
top of that data:

- **Monthly sales summary** emailed on the 1st: gross sales, discounts, refunds, net, tax collected by province, shipping, order count, average order value, compared with the previous month and the same month last year
- **Best sellers and slow movers** by SKU and collection, from the line-item CSVs
- **Repeat-customer rate** from the archived customer ids (no personal details needed)
- **Tax summary** per province/country for filing, in the shop's own timezone rather than UTC
- **Year-end export** bundling twelve months of CSVs for the accountant

Open questions to settle first: who receives the reports and how (email, a
private page, a shared drive), the reporting timezone, and whether inventory
levels should be archived too so reports can show stock turnover.

### Other items found while working

- **Restore tooling** for the catalogue snapshots (backups are export-only today)
- **Reporting timezone**: archive months are UTC; consider switching to the shop's own timezone (Shopify's `ianaTimezone`) before reports depend on it
- **Lint warnings**: 78 warnings (no errors) remain, mostly `no-explicit-any` in tests; fix opportunistically and consider making warnings fail CI once the count is low
- **Stale docs**: `15-production-readiness-audit.md` (2026-08-30) predates many fixes; re-audit before launch and mark resolved items
