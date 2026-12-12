# Shopify Automation Worker

## Overview

The Cloudflare Worker at `workers/shopify-proxy.ts` provides two server-side automation capabilities alongside the storefront frontend:

1. **Webhook receiver** — HMAC-verified Shopify webhook ingress
2. **Scheduled backup** — daily Cron that snapshots products/collections, keeps a durable order archive with monthly accounting CSVs, and prunes old snapshots (all in R2)

Admin API credentials and the webhook secret are Cloudflare Worker secrets, never `VITE_`-prefixed and never in the repo (see [Credentials](#credentials)). A failed nightly run is emailed (see [Failure alerts](#failure-alerts)).

The Worker no longer proxies the Admin API: the storefront reads the Catalog through the Storefront API only ([ADR 0003](./adr/0003-catalog-reads-use-the-storefront-api-only.md)).

## Architecture

```
Browser (React SPA)
  └── shopifyFetch() → Storefront API (direct, public token)

Cloudflare Worker (workers/shopify-proxy.ts)
  ├── fetch()
  │   └── POST /api/shopify/webhook → HMAC-verified webhook receiver
  └── scheduled() — Cron "0 3 * * *"
      ├── 1. Snapshot products + collections → R2 backups/<date>/
      ├── 2. Orders updated since the cursor → R2 orders/archive/ + reports/accounting/
      └── 3. Prune backups/ older than BACKUP_RETENTION_DAYS → KV latest-backup
```

## Route Reference

| Route/Trigger | Purpose | Guard |
|---|---|---|
| `POST /api/shopify/webhook` | Webhook receiver (`orders/create`, `inventory_levels/update`) | HMAC-SHA256 verification via Web Crypto, constant-time compare, 401 on mismatch |
| `scheduled()` — Cron `0 3 * * *` | Daily backup export to R2 | try/catch with structured `console.error`; stops if the Admin credentials or the R2 binding are missing; every failure is emailed to `ALERT_TO` |

## Credentials

Shopify stopped creating legacy custom apps (the kind that show a permanent
`shpat_` token once) on 2026-01-01. New apps are made in the Dev Dashboard and
use the client credentials grant: the Worker exchanges the app's client ID and
secret for an Admin token that lives 24 hours, and asks again when it nears
expiry (`workers/admin-auth.ts`). This only works when the app and the store are
in the same Shopify organization and the app is installed on the store;
otherwise the exchange fails with `shop_not_permitted` or `app_not_installed`,
and the alert email names that code.

| Secret | When |
|---|---|
| `SHOPIFY_CLIENT_ID`, `SHOPIFY_CLIENT_SECRET` | Normal case. `deploy.yml` passes them with `--secrets-file`: on dev the "dev-store" app's `E2E_SHOPIFY_CLIENT_ID`/`E2E_SHOPIFY_CLIENT_SECRET` (GitHub environment `dev`), in production `SHOPIFY_ADMIN_CLIENT_ID`/`SHOPIFY_ADMIN_CLIENT_SECRET` (GitHub environment `production`) |
| `SHOPIFY_ADMIN_ACCESS_TOKEN` | Only for a legacy custom app made before 2026; wins over the client credentials when set. `wrangler secret put SHOPIFY_ADMIN_ACCESS_TOKEN --env <env>` |
| `SHOPIFY_WEBHOOK_SECRET` | Only for webhooks made in Settings → Notifications. Webhooks the app subscribes are signed with its client secret, which the Worker uses when this is unset |

Scopes for the production app: `read_products`, `read_orders`, and
`read_all_orders` for history older than 60 days (below). Read only: the
backup never writes to Shopify.

## Failure alerts

Any failed run (missing credentials or R2 binding, or any phase) logs
`backup.failed` and emails `ALERT_TO` from `alerts@notify.houseofmornii.com`
through the `ALERT_EMAIL` `send_email` binding: the store, the date, each failed
phase with its error, and what was written. If the email itself fails it logs
`backup.alert_failed`; without the binding it logs `backup.alert_not_configured`.

The binding can only send to a verified Email Routing destination address
(Cloudflare dashboard → Email Routing → Destination addresses). To change the
recipient, verify the new address there, then set both `destination_address`
and `ALERT_TO` in `wrangler.toml` for that environment.

A run that never starts (the Worker or its Cron trigger deleted) sends nothing;
`latest-backup` in `BACKUP_INDEX` going stale is the sign of that.

## Backup Export

The nightly run (`runScheduledBackup` in `workers/shopify-proxy.ts`) has three
independent phases. One failing does not skip the others; any failure is logged
as `backup.failed` with the phase and emailed, and `latest-backup` is only
updated after a fully successful run. See the diagram in
[18 — System Diagrams](./18-system-diagrams.md#3d-nightly-jobs-utc).

### 1. Catalogue snapshots

- Paginated Admin API queries in `workers/backup-queries.ts` (cursor pagination via `pageInfo.hasNextPage` / `endCursor`, API `2026-01`)
- Written to `backups/<YYYY-MM-DD>/products.json` and `collections.json`
- For disaster recovery; there is no automated restore tooling

### 2. Order archive and accounting export (`workers/order-archive.ts`)

Orders are not snapshotted. Without the `read_all_orders` scope the Admin API
only returns the last 60 days of orders, so a nightly full export would only
ever hold 60 days. Instead:

- Each run fetches the orders **updated** since the KV cursor `orders-archive-cursor`, oldest first (`sortKey: UPDATED_AT`, `updated_at:>='<cursor>'`)
- Each order is merged by id into `orders/archive/<YYYY-MM>.json`, keyed by the UTC month of `createdAt`. A newer copy always wins, so refunds and cancellations update the archived order
- Every month touched is re-exported as two CSVs, ready for a spreadsheet or an accountant:
  - `reports/accounting/<YYYY-MM>-orders.csv`: one row per order with subtotal, discounts, shipping, tax, total, refunded, net after refunds, tax lines, discount codes, shipping region, statuses
  - `reports/accounting/<YYYY-MM>-line-items.csv`: one row per line item with SKU, quantity, unit price, discount, line total
- The cursor only advances after the archive writes, so a failed run is simply repeated
- Cost and limits: 4 orders a page with up to 25 line items each (keeps each request under Shopify's 1,000-point query cost), at most 25 pages a run. A larger backlog (the first run, a very busy day) continues the next night. Orders with more than 25 line items are flagged `line_items_truncated=true`
- Months are UTC calendar months. An order placed late on the last evening of a month in a timezone behind UTC (anywhere in the Americas) lands in the next UTC month
- CSV cells that look like spreadsheet formulas are prefixed with `'` so opening the file cannot run them

**Personal data:** the archive keeps the Shopify customer id and the shipping
city, province, postcode and country (for tax reporting). It does not keep email,
names, phone numbers or street addresses.

**The 60-day window:** an order is archived while Shopify still shows it. A
change made to an order more than 60 days old (a late refund) is not seen
without `read_all_orders`. Enabling that scope on the Admin API app closes the
gap and lets the first run back-fill the store's full history.

### 3. Retention

- `backups/` snapshots older than `BACKUP_RETENTION_DAYS` (default 90; set it as a Worker var to change) are deleted
- `orders/archive/` and `reports/accounting/` are never pruned by the Worker. Keep them at least as long as your accountant and tax authority require (commonly 6 to 7 years)

- `BACKUP_INDEX` KV `latest-backup` holds `{ date, keys, counts, orders, pruned, completedAt }`

### Checking Backup Health

```bash
npx wrangler tail                      # live logs — look for "backup.complete" or "backup.failed"
npx wrangler kv key get latest-backup --namespace-id=<BACKUP_INDEX id>
npx wrangler r2 object get shopify-backups-production/backups/<date>/products.json --file=./products.json --remote
# This month's accounting export
npx wrangler r2 object get shopify-backups-production/reports/accounting/<YYYY-MM>-orders.csv --file=./orders.csv --remote
```

### Manual Backup Testing

```bash
npm run test:backup-export
# or
npx tsx scripts/test-backup-export.ts
```

Requires `SHOPIFY_ADMIN_ACCESS_TOKEN` and `SHOPIFY_STORE_DOMAIN` in `.env.local` (non-`VITE_`-prefixed). The script does not do the client credentials exchange; the Worker does.

## Webhook Receiver

- HMAC verification and topic dispatch in `workers/webhook.ts`
- On valid signature, branches on `X-Shopify-Topic` (`orders/create`, `inventory_levels/update`) to structured-log + notification-stub side effects
- Returns `200` immediately on valid webhooks so Shopify does not retry
- Invalid/missing signatures return `401` and are logged as `webhook.hmac_invalid`

### Webhook Registration

Prefer subscribing through the app (Admin API below, or the app's configuration): those webhooks are signed with the app's client secret, which the Worker already has. Webhooks made in Shopify Admin → Settings → Notifications → Webhooks are signed with a store-level key instead; set it as `SHOPIFY_WEBHOOK_SECRET`.

```graphql
mutation {
  webhookSubscriptionCreate(
    topic: ORDERS_CREATE
    webhookSubscription: { callbackUrl: "https://<domain>/api/shopify/webhook", format: JSON }
  ) {
    webhookSubscription { id }
    userErrors { field message }
  }
}
```

## Worker Security Model

- Admin credentials and the webhook secret never leave the Cloudflare edge (Worker secrets, never `VITE_`-prefixed)
- Exchanged Admin tokens live only in the Worker's memory; failure messages keep only Shopify's short error code
- The webhook route requires a valid HMAC-SHA256 signature (401 on mismatch/missing) and returns 200 quickly on success
- All other paths return 404

## Deployment

### First-Time Setup

The R2 buckets (`shopify-backups-dev`, `shopify-backups-production`) and KV
namespaces exist and are bound in `wrangler.toml`; both buckets are private (no
`r2.dev` URL, no custom domain). For production:

1. In the Shopify Dev Dashboard, in the organization that owns the production
   store, create an app with the read scopes above and install it on the store.
2. Add its client ID and secret to the GitHub environment `production` as
   `SHOPIFY_ADMIN_CLIENT_ID` and `SHOPIFY_ADMIN_CLIENT_SECRET`.
3. The next production deploy passes them to the Worker. Without them the deploy
   warns and the first nightly run emails a `setup` failure.

### CI/CD

`.github/workflows/deploy.yml` deploys `shopify-automation-worker-dev` on every
push to `dev` and `shopify-automation-worker-production` on `main`, with
`.github/scripts/write-secrets-file.sh` writing the client credentials for
`wrangler deploy --secrets-file`. Secrets left out of the file stay on the
Worker, so a hand-set `SHOPIFY_ADMIN_ACCESS_TOKEN` or `SHOPIFY_WEBHOOK_SECRET`
survives deploys.

## Key Files

| File | Role |
|---|---|
| `workers/shopify-proxy.ts` | Cloudflare Worker: webhook receiver, scheduled backup, failure alert |
| `workers/admin-auth.ts` | Admin tokens: permanent token or client credentials exchange, cached |
| `workers/mail.ts` | Plain-text messages for the `send_email` binding (shared with the enquiry Worker) |
| `workers/backup-queries.ts` | Paginated Admin API GraphQL queries for the product/collection snapshots |
| `workers/order-archive.ts` | Incremental order archive and monthly accounting CSVs |
| `workers/webhook.ts` | Webhook HMAC verification + topic dispatch |
| `wrangler.toml` | Worker deployment config: entry, Cron trigger, R2/KV bindings, vars |
| `.github/workflows/deploy.yml` | CI/CD: tests, then deploys the Workers per environment (the storefront is `deploy-site.yml`) |

## Out of Scope

- Any admin UI (merchant uses Shopify's own dashboard)
- Write/mutation automation to Shopify (backups are read-only)
- Automated restore tooling (backups are captured now; a restore script is a future iteration)
- External notification integrations beyond the log-based stub in `webhook.ts`
