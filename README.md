# House of Mornii Shop

The House of Mornii storefront: a React (Vite, Tailwind) app on Shopify's
Storefront API, served from Cloudflare Workers, with small Workers for
Customer sign-in, enquiries, Shopify webhooks and backups.

## Development

```bash
npm install
npm run dev
```

Needs real Shopify credentials in `.env.local` (see `.env.example` and
[07 - Deployment](docs/07-deployment.md)).

## Build

```bash
npm run build
npm run preview
```

## Documentation

- [Documentation index](docs/00-index.md): architecture, Shopify, state, styling, testing, deployment and more
- [HTTP API Reference](docs/20-http-api.md): every `/api/*` endpoint and scheduled job
- [Checking Things by Hand](docs/21-checking-by-hand.md): quick checks, deploy and rollback
