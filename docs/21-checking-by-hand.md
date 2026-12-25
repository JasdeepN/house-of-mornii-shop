# 21 - Checking Things by Hand

Quick checks for the live pieces, what a good answer looks like, and how to
roll each one back. Use `dev.houseofmornii.com` unless you mean production.
Endpoint details are in [20 - HTTP API Reference](20-http-api.md).

## The site

| Check | How | Good result |
|---|---|---|
| Site serves | open https://dev.houseofmornii.com | home page with products; the dev store banner on dev only |
| Deep links work | open `/products/<handle>` directly | the product page, not a Cloudflare 404 (the site Worker serves `index.html` for unknown paths) |
| Which build is live | Workers & Pages → `dev-hom` → Deployments | the newest deployment matches the commit you expect |

## The API Workers

```bash
# Unknown route answers JSON 404, which proves the Worker's route is attached
curl -s https://dev.houseofmornii.com/api/customer/nope
# → {"error":"Not found"}

# Nobody signed in
curl -s -o /dev/null -w '%{http_code}\n' https://dev.houseofmornii.com/api/customer/session
# → 401

# Enquiry from the wrong origin is refused
curl -s -X POST -H 'Content-Type: application/json' -H 'Origin: https://example.com' \
  -d '{}' https://dev.houseofmornii.com/api/enquiry
# → {"error":"forbidden"}

# Webhook without a signature is refused
curl -s -o /dev/null -w '%{http_code}\n' -X POST -d '{}' https://dev.houseofmornii.com/api/shopify/webhook
# → 401
```

| Check | How | Good result |
|---|---|---|
| Sign-in end to end | in a browser: Account → Sign in, finish on Shopify | back on the site, signed in; `/api/customer/session` answers `200` with your name in that browser |
| Enquiry end to end | send the enquiry form on a Product page on dev | "sent" in the page, and the email arrives at the dev `ENQUIRY_TO` |
| Last nightly backup | `npx wrangler kv key get latest-backup --namespace-id=<BACKUP_INDEX id>` (ids in `wrangler.toml`) | today's date and a success result |
| Backup files | `npx wrangler r2 object get shopify-backups-dev/<key> --file=out.json --remote` | the file is there and parses |
| Live logs | `npx wrangler tail enquiry-dev` (or `customer-session-dev`, `shopify-automation-worker-dev`) while you repeat the step | the outcome line, no errors |
| Tests | `npm run test:run`; `npm run test:e2e:read-only` against any site; `npm run test:e2e` against dev ([16 - End-to-End Tests](16-end-to-end-tests.md)) | all pass |

Shopify's side: Settings → Notifications → Webhooks (or the app's webhook
list) shows each delivery and its response code.

## Deploy

- Push to `dev`: `deploy-site.yml` lints, type-checks, runs the unit tests,
  builds and deploys the site to `dev-hom`, waits for it to serve, then runs
  the full end-to-end suite. `deploy.yml` deploys the API Workers' dev
  versions.
- Push to `main`: the same for `prod-hom` and the production Workers, and only
  for code that already has a green dev run; production then gets the
  read-only end-to-end tests.
- Any other branch deploys nothing.

## Rollback

Each Worker rolls back on its own, and none of these touch Shopify data.

- **Site**: Workers & Pages → `dev-hom` or `prod-hom` → Deployments →
  Rollback. From the command line, use the config of the site you mean,
  because the config decides which Worker is rolled back:

  ```bash
  # dev-hom
  npx wrangler deployments list -c wrangler.site.dev.jsonc
  npx wrangler rollback <version id> -c wrangler.site.dev.jsonc

  # prod-hom
  npx wrangler deployments list -c wrangler.site.production.jsonc
  npx wrangler rollback <version id> -c wrangler.site.production.jsonc
  ```
- **An API Worker**: the same, with its own config and `--env`, for example
  `npx wrangler deployments list -c wrangler.enquiry.toml --env production`.
- **Code in git**: revert on `dev`, let it deploy and test, then merge to `main`.
- **Backups and archive in R2**: nothing to roll back; each run only adds or
  rewrites the current month's files, and old snapshots are pruned on a
  schedule.
- **Catalogue sync** writes only to the dev store. To stop it, remove its
  cron trigger in the dashboard; a later deploy puts it back.

The Pages steps in [12 - Deployment & Operations](12-deployment-operations.md)
predate the move to Workers; use the steps above for the site.
