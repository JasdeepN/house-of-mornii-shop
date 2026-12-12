# 19 — Roadmap and Open Items

**Last updated:** 2026-12-12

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
| Make `contact@houseofmornii.com` receive mail | The apex MX is a Microsoft 365 placeholder (`ms54512463.msv1.invalid`) and Cloudflare reports Email Routing "misconfigured"; production enquiries go to contact@ | Finish Microsoft 365 setup, or route contact@ through Cloudflare Email Routing |
| Set analytics IDs and contact email | `VITE_GA4_MEASUREMENT_ID`, `VITE_META_PIXEL_ID`, `VITE_CONTACT_EMAIL` | The CSP already allows GA4 and Meta Pixel |

## Soon after launch

| Item | Why | Notes |
|---|---|---|
| Alert on backup failure | `backup.failed` is only a log line; a broken nightly backup would go unnoticed | Cloudflare Workers Logs alert, or have the Worker email via a `send_email` binding as the enquiry Worker does |
| Enable `read_all_orders` on the Admin API app | Without it the order archive cannot see orders older than 60 days, so late refunds on old orders are missed and history before the first run is not back-filled | See [08](./08-shopify-automation-worker.md#2-order-archive-and-accounting-export-workersorder-archivets) |
| Weekly scheduled dev end-to-end run | A quiet month lets the saved Customer session expire and blocks the next production deploy | Add a `schedule:` trigger to `deploy-site.yml` (dev only) |
| Error monitoring | Browser errors are only logged to the console (`src/lib/logger.ts`); nobody sees production crashes | Sentry has a free tier; Cloudflare Workers Logs covers the Workers |
| Webhook notifications | `notify()` in `workers/webhook.ts` is a stub | Decide what should notify whom (new order, low stock) |
| Restrict R2 access | The backup bucket holds order data with customer ids and shipping regions | Confirm no public bucket URL, limit API tokens that can read it |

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
