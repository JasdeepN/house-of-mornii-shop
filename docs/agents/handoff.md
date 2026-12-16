# Handoff: production-readiness work (2026-12-12)

Read this first if you are picking up the "get House of Mornii production ready"
work in a new session. Open items are kept in [`docs/19-roadmap.md`](../19-roadmap.md);
this note covers the state, the decisions and the rules agreed with the owner.

## Rules from the owner

- **`dev` is free to change.** Merge and push to `dev` whenever the checks pass, to
  test the live build, Cloudflare and asset connections.
- **`main` (production) needs the owner's go-ahead.** Only major, fully tested,
  proven builds go to prod. Never push to `main` without asking.
- Work on a `claude/<topic>-<timestamp>` branch, then fast-forward `dev`. Do not
  force-push.
- No pull requests unless asked.

## Production right now: coming-soon page

Since 2026-12-13 `houseofmornii.com` and `www.` serve a one-page holding page
(`coming-soon/`, config `wrangler.site.coming-soon.jsonc`), at the owner's request.
Every path returns it with HTTP 200 and `noindex`. It is `prod-hom` version 6, uploaded through the Cloudflare API. Version 5 served the page
as plain text because its files were uploaded without a content type; anyone uploading
assets by API must give each file its type (`text/html`, `image/svg+xml`), or deploy
with `npx wrangler deploy -c wrangler.site.coming-soon.jsonc`, which sets them.

- **Launching means replacing it.** Any "Deploy site" run on `main` (a push to
  `main` or a manual run) deploys the storefront over it. So a push to `main` that
  is not the launch brings the shop back early; put the page back afterwards with
  `npx wrangler deploy -c wrangler.site.coming-soon.jsonc`.
- **To bring the old storefront back without a deploy**, deploy `prod-hom`
  version 4 (`6aff8086-2c60-4d6a-840c-0459a23c4be4`, built from `main` on
  2026-10-16): Cloudflare dashboard → Workers → `prod-hom` → Deployments, or
  `npx wrangler rollback 6aff8086-2c60-4d6a-840c-0459a23c4be4 --name prod-hom`.
- No production API Workers exist yet (`customer-session-production`,
  `enquiry-production` and `shopify-automation-worker-production` have never
  been deployed), so nothing else answers on `houseofmornii.com`.

The owner's partner adds products in the dev store. Their step-by-step guide is
a Claude doc in the owner's account ("Adding products to the House of Mornii dev
site"). Open question for the owner: enter the real catalog in the production
store instead, and let the nightly catalog sync copy it to dev (needs
`PROD_CLIENT_ID`/`PROD_CLIENT_SECRET`, roadmap).

## Done (all on `dev`)

| Commit | What |
|---|---|
| `7a801de` | CI runs lint, type-check and unit tests before the build, in both workflows. Lint and TS errors fixed. CSP in `public/_headers` tightened. `/_health` is in dev builds only. |
| `8de1e1f`, `af87aca` | Order archive in `workers/order-archive.ts`: R2 `orders/archive/YYYY-MM.json` plus monthly accounting CSVs in `reports/accounting/`. Snapshots kept 90 days (`BACKUP_RETENTION_DAYS`). Workers type-checked (`tsconfig.workers.json`). System diagrams (`docs/18`) and roadmap (`docs/19`). |
| `1200bb6` onward | E2E mailbox Worker `workers/e2e-mailbox.ts`. It receives the Shopify sign-in code so `npm run e2e:session` can refresh the test session without anyone's inbox. |
| Second session (branch `claude/backup-auth-alerts-20261212`) | The backup and catalog-sync Workers had **no secrets on Cloudflare**, so no backup had ever run (both R2 buckets were empty). Shopify no longer issues permanent tokens to new apps, so the Workers now take a Dev Dashboard app's client ID and secret and exchange them for 24-hour tokens (`workers/admin-auth.ts`). `deploy.yml` passes the dev store's "dev-store" app credentials to both dev Workers. A failed backup now emails `ALERT_TO` (`ALERT_EMAIL` binding). `e2e.yml` has a weekly schedule that runs the full suite on dev. |
| Third session (branch `claude/coming-soon-20261213`) | Production replaced by the coming-soon page (above). Stray Worker `shopify-automation-worker` deleted. Design mockups on dev at `/v1`–`/v3` for the stakeholder's review. On 2026-12-16 the stakeholder picked v1; it is now the real design. New dev-only mockup looks (Peacock, Photo sizes) and a photo checker live in `src/mockups` (`docs/05-styling-system.md`). Later that day the stakeholder picked the Full photos and Clear text looks: product photos fill their frames, and page content (not the header, menu or footer) uses the clearer type in `src/styles/clear-text.css`. |

Baseline after these: 66 test files pass, lint has 0 errors, and both type-checks
are clean.

## E2E mailbox: state

- KV namespace `e2e-mailbox-codes-dev` (`a137f49c9e2a4670a5e3b1631b8da188`) is
  created and bound in `wrangler.e2e-mailbox.toml`.
- Worker `e2e-mailbox-dev` is deployed by `deploy.yml` on `dev`.
- Email Routing rule `hom-e2e@notify.houseofmornii.com` → `e2e-mailbox-dev` exists
  (rule id `08b98459ce5f49718545820dc47fa538`, zone `houseofmornii.com`).
- **Why `notify.` and not the apex:** the apex MX is a Microsoft 365 placeholder
  (`ms54512463.msv1.invalid`). Leave it alone; `notify.` already routes to Cloudflare.
- **Left for the owner:**
  1. In the dev store's Shopify Admin, change the test Customer's email to
     `hom-e2e@notify.houseofmornii.com`. Proposed alternative, not yet approved: a
     one-off `workflow_dispatch` job that does it with the E2E Admin API
     credentials. It only works if that app has `write_customers`.
  2. On their own machine, run `npx wrangler login`, then
     `npm run e2e:session -- --github`. Shopify's sign-in bot check blocks cloud
     and CI IPs, so this cannot run in a cloud session.

## Blockers before production

1. `E2E_CUSTOMER_SESSION` has expired, so the signed-in dev e2e journeys fail
   (the dev run of `c396eda` failed only those 4 tests).
   `.github/scripts/require-dev-green.sh` blocks prod until the same tree has a
   green dev "Deploy site" run. Fixed by the mailbox steps above.
2. `wrangler.customer-session.toml` has production `CLIENT_ID = "SET_ME"`, so
   Customer sign-in would fail on houseofmornii.com.
3. **Production enquiries cannot be delivered yet, for two reasons.**
   `contact@houseofmornii.com` has no mailbox (the apex MX is the `.invalid`
   placeholder; Cloudflare reports Email Routing "misconfigured"). And a
   `send_email` binding can only send to a verified Email Routing destination
   address; the account has exactly one (the developer's hotmail), not
   contact@. Ask the owner where contact@ should go; once it receives mail, add
   it as a destination address and verify it. Watch the first production deploy
   of `enquiry-production`: wrangler may refuse the unverified binding.
4. **Production backup credentials.** The owner creates a Dev Dashboard app with
   read scopes in the production store's organization and sets
   `SHOPIFY_ADMIN_CLIENT_ID`/`SHOPIFY_ADMIN_CLIENT_SECRET` on the GitHub
   environment `production` (docs/08, Credentials). Without them the production
   deploy warns and the first nightly run emails a `setup` failure.
5. The desktop e2e flake "signed out › Sign in leads to hosted sign-in page"
   passed on the `c396eda` run. Keep watching it.

## Check next session

- **First real backup on dev: passed** (2026-12-13 03:00 UTC, done 03:00:31).
  `latest-backup` reports 27 Products, 11 Collections and 31 Orders (month
  2026-10, no backlog). `shopify-backups-dev` holds
  `backups/2026-12-13/products.json`, `collections.json`,
  `orders/archive/2026-10.json` and `reports/accounting/2026-10-*.csv`. The
  "dev-store" app's scopes are enough.
- **Signed-in e2e journeys fail** (checkout and sign-in, both viewports, since at
  least `3036de1`): the saved `E2E_CUSTOMER_SESSION` looks expired. The owner
  runs `npm run e2e:session` and updates the secret on the GitHub environment
  `dev`. The other 127 journeys pass.
- **Catalog sync on dev** still logs `catalog_sync.missing_prod_credentials`
  until the owner sets `PROD_CLIENT_ID`/`PROD_CLIENT_SECRET` (roadmap).
- **Stray Worker** `shopify-automation-worker` (no env suffix, holding copies of
  the enquiry secrets) was deleted on 2026-12-13 with the owner's agreement.

See `docs/19-roadmap.md` for the rest (policies, analytics IDs,
`read_all_orders`, catalog-sync production credentials, error monitoring,
automated reports).

## Session environment notes

- **Cloudflare:** the claude.ai connector "Cloudflare API MCP Server" works and
  covers the full API (Email Routing, Worker secret names, R2, KV included). The `cloudflare` plugin cannot
  connect from a cloud session because the network proxy blocks
  `mcp.cloudflare.com`.
- **Unreachable from cloud sessions:** `dev.houseofmornii.com`, `*.myshopify.com`,
  `shopify.dev` and the Plane tracker. Verify the live site through the CI e2e
  runs (`gh api repos/JasdeepN/house-of-mornii-shop/actions/runs?branch=dev`).
- **GitHub:** secret values are never readable. Only workflows can use
  `CLOUDFLARE_API_TOKEN` and the `E2E_*` secrets.
- **Stale branch:** `claude/optimistic-cray-01vqfr` (`d3b7a61`) is an early
  main-based attempt that `dev` supersedes. The owner agreed to delete it, but
  cloud sessions can only push to `dev`, so the owner deletes it. The other
  `claude/*` branches are already in `dev`.
- **Shopify:** the `shopify-plugin` skills are installed, but nothing in the
  session can edit Admin data. The `web-fetch` agent can read shopify.dev and
  help.shopify.com even though the container cannot.
- **GitHub:** `gh api` can dispatch workflows from here
  (`GITHUB_REPOSITORY=JasdeepN/house-of-mornii-shop E2E_TIER=read-only
  .github/scripts/run-dev-e2e.sh` is a harmless test of the weekly runner).
  Environment protection rules are not readable through the proxy.
