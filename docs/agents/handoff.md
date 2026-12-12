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

## Done (all on `dev`)

| Commit | What |
|---|---|
| `7a801de` | CI runs lint, type-check and unit tests before the build, in both workflows. Lint and TS errors fixed. CSP in `public/_headers` tightened. `/_health` is in dev builds only. |
| `8de1e1f`, `af87aca` | Order archive in `workers/order-archive.ts`: R2 `orders/archive/YYYY-MM.json` plus monthly accounting CSVs in `reports/accounting/`. Snapshots kept 90 days (`BACKUP_RETENTION_DAYS`). Workers type-checked (`tsconfig.workers.json`). System diagrams (`docs/18`) and roadmap (`docs/19`). |
| `1200bb6` onward | E2E mailbox Worker `workers/e2e-mailbox.ts`. It receives the Shopify sign-in code so `npm run e2e:session` can refresh the test session without anyone's inbox. |

Baseline after these: 65 test files and 628 tests pass, lint has 0 errors, and both
type-checks are clean.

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

1. `E2E_CUSTOMER_SESSION` has expired, so the signed-in dev e2e journeys fail.
   `.github/scripts/require-dev-green.sh` blocks prod until the same tree has a
   green dev "Deploy site" run. Fixed by the mailbox steps above.
2. `wrangler.customer-session.toml` has production `CLIENT_ID = "SET_ME"`, so
   Customer sign-in would fail on houseofmornii.com.
3. **`contact@houseofmornii.com` probably cannot receive mail.** The apex MX is
   the `.invalid` placeholder, and Cloudflare reports the zone's Email Routing as
   "misconfigured". Production enquiries are sent there. Ask the owner whether
   Microsoft 365 setup is in progress, or where contact@ should go.
4. One desktop e2e flake: "signed out › Sign in leads to hosted sign-in page".
   The Shopify page's email field was not visible, probably the bot check. It
   passed on phone. Watch it on the next green run.

See `docs/19-roadmap.md` for the rest (policies, analytics IDs, backup-failure
alert, `read_all_orders`, weekly scheduled e2e, automated reports).

## Session environment notes

- **Cloudflare:** the claude.ai connector "Cloudflare API MCP Server" works and
  covers the full API (Email Routing included). The `cloudflare` plugin cannot
  connect from a cloud session because the network proxy blocks
  `mcp.cloudflare.com`.
- **Unreachable from cloud sessions:** `dev.houseofmornii.com`, `*.myshopify.com`,
  `shopify.dev` and the Plane tracker. Verify the live site through the CI e2e
  runs (`gh api repos/JasdeepN/house-of-mornii-shop/actions/runs?branch=dev`).
- **GitHub:** secret values are never readable. Only workflows can use
  `CLOUDFLARE_API_TOKEN` and the `E2E_*` secrets.
- **Stale branch:** `claude/optimistic-cray-01vqfr` (`d3b7a61`) is an early
  main-based attempt that `dev` supersedes. Do not merge it; delete it when the
  owner agrees. The other `claude/*` branches are already in `dev`.
- **Shopify:** no Shopify MCP or plugin tools were available. Shopify's official
  MCP servers (Dev docs, Storefront, Customer Account) cannot edit Admin data anyway.
