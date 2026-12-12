# Shopify Automation Worker

## Overview

The Cloudflare Worker at `workers/shopify-proxy.ts` provides two server-side automation capabilities alongside the storefront frontend:

1. **Webhook receiver** — HMAC-verified Shopify webhook ingress
2. **Scheduled backup** — daily Cron that snapshots products/collections, keeps a durable order archive with monthly accounting CSVs, and prunes old snapshots (all in R2)

The Admin token (`SHOPIFY_ADMIN_ACCESS_TOKEN`) and webhook secret (`SHOPIFY_WEBHOOK_SECRET`) are stored as Cloudflare Worker secrets — never `VITE_`-prefixed, never in the repo.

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
| `scheduled()` — Cron `0 3 * * *` | Daily backup export to R2 | try/catch with structured `console.error`; aborts cleanly if Admin token or R2 binding missing |

## Backup Export

The nightly run (`runScheduledBackup` in `workers/shopify-proxy.ts`) has three
independent phases. One failing does not skip the others; any failure is logged
as `backup.failed` with the phase, and `latest-backup` is only updated after a
fully successful run. See the diagram in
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

Requires `SHOPIFY_ADMIN_ACCESS_TOKEN` and `SHOPIFY_STORE_DOMAIN` in `.env.local` (non-`VITE_`-prefixed).

## Webhook Receiver

- HMAC verification and topic dispatch in `workers/webhook.ts`
- On valid signature, branches on `X-Shopify-Topic` (`orders/create`, `inventory_levels/update`) to structured-log + notification-stub side effects
- Returns `200` immediately on valid webhooks so Shopify does not retry
- Invalid/missing signatures return `401` and are logged as `webhook.hmac_invalid`

### Webhook Registration

Register in Shopify Admin → Settings → Notifications → Webhooks, or via Admin API:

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

- Admin token and webhook secret never leave the Cloudflare edge (Worker secrets, never `VITE_`-prefixed)
- CORS headers allow browser requests from the Pages-deployed frontend on the admin proxy route only
- The admin proxy route rejects `mutation` operations (403) and only accepts `POST`
- The webhook route requires a valid HMAC-SHA256 signature (401 on mismatch/missing) and returns 200 quickly on success
- All other paths return 404

## Deployment

### First-Time Setup

1. Create R2 bucket and KV namespace:
   ```bash
   npx wrangler r2 bucket create shopify-backups
   npx wrangler kv namespace create BACKUP_INDEX
   ```
   Copy the returned KV namespace `id` into `wrangler.toml`'s `[[kv_namespaces]]` block.

2. Set non-secret vars in `wrangler.toml` (`SHOPIFY_STORE_DOMAIN`) to production values.

3. Provision Worker secrets out-of-band:
   ```bash
   npx wrangler secret put SHOPIFY_ADMIN_ACCESS_TOKEN
   npx wrangler secret put SHOPIFY_WEBHOOK_SECRET
   ```
   - `SHOPIFY_ADMIN_ACCESS_TOKEN`: Requires `read_products` and `read_orders` scopes for backup export
   - `SHOPIFY_WEBHOOK_SECRET`: Generate with `openssl rand -hex 32`

4. Deploy manually to verify:
   ```bash
   npx wrangler deploy
   ```

### CI/CD

Worker deployment is automated in `.github/workflows/deploy.yml` (gated to `main`) via `cloudflare/wrangler-action@v3` running `wrangler deploy`. Worker secrets are provisioned once out-of-band via `wrangler secret put` — never in CI logs.

## Key Files

| File | Role |
|---|---|
| `workers/shopify-proxy.ts` | Cloudflare Worker router: admin proxy, webhook receiver, scheduled backup |
| `workers/backup-queries.ts` | Paginated Admin API GraphQL queries for the product/collection snapshots |
| `workers/order-archive.ts` | Incremental order archive and monthly accounting CSVs |
| `workers/webhook.ts` | Webhook HMAC verification + topic dispatch |
| `wrangler.toml` | Worker deployment config: entry, Cron trigger, R2/KV bindings, vars |
| `.github/workflows/deploy.yml` | CI/CD: builds frontend, deploys to Pages, deploys the Worker (main only) |

## Out of Scope

- Any admin UI (merchant uses Shopify's own dashboard)
- Write/mutation automation to Shopify (proxy route remains mutation-blocked; backups are read-only)
- Automated restore tooling (backups are captured now; a restore script is a future iteration)
- External notification integrations beyond the log-based stub in `webhook.ts`
