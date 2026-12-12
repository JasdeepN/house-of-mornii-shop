# 18 — System Diagrams

**Last verified against the code:** 2026-12-12 (`dev`).

The diagrams for the whole system: what talks to what, where data lives, how a
change reaches production. They are written in [Mermaid](https://mermaid.js.org),
which GitHub, VS Code and most Markdown viewers render directly from this file,
so they are reviewed and versioned with the code. When you change a Worker, a
route, a binding or a workflow, update the matching diagram in the same pull
request.

Contents:

1. [System context](#1-system-context): who and what the shop depends on
2. [Containers](#2-containers): the storefront, the Workers and their storage
3. [Data flows](#3-data-flows): browse and buy, sign-in, enquiries, nightly jobs
4. [Where data lives](#4-where-data-lives)
5. [Delivery pipeline](#5-delivery-pipeline): from a commit to production
6. [Environments](#6-environments)

---

## 1. System context

```mermaid
flowchart LR
    shopper([Shopper])
    owner([Store owner])

    subgraph hom["House of Mornii (Cloudflare)"]
        site["Storefront + Workers<br/>houseofmornii.com"]
    end

    shopify["Shopify<br/>catalogue, carts, checkout,<br/>customer accounts, orders"]
    email["Cloudflare Email Routing<br/>contact@houseofmornii.com"]
    analytics["GA4 / Meta Pixel<br/>(only when IDs are set)"]
    gh["GitHub<br/>code + Actions CI"]

    shopper -- browses, buys, signs in --> site
    shopper -- pays on hosted checkout --> shopify
    site -- Storefront, Customer Account<br/>and Admin APIs --> shopify
    site -- enquiries --> email
    email -- forwards --> owner
    site -. page views .-> analytics
    owner -- manages products,<br/>orders, policies, brand --> shopify
    gh -- deploys --> hom
```

---

## 2. Containers

Everything on `houseofmornii.com` is a Cloudflare Worker. The storefront Worker
serves the built React app as static assets; the `/api/*` Workers are attached
by routes, which take precedence over the storefront on the same hostname.

```mermaid
flowchart TB
    browser["Browser<br/>React 19 SPA"]

    subgraph cf["Cloudflare — houseofmornii.com"]
        direction TB
        siteW["prod-hom<br/>static assets (dist/), _headers,<br/>SPA fallback"]
        custW["customer-session<br/>/api/customer/*"]
        enqW["enquiry<br/>/api/enquiry"]
        autoW["shopify-automation-worker<br/>/api/shopify/webhook<br/>+ Cron 03:00 UTC"]
        syncW["catalog-sync-worker<br/>Cron 02:00 UTC<br/>(dev only)"]

        sessKV[("KV SESSIONS")]
        rateKV[("KV RATE")]
        idxKV[("KV BACKUP_INDEX")]
        r2[("R2 shopify-backups")]
        mail["send_email binding"]
        turn["Turnstile"]
    end

    subgraph shop["Shopify"]
        sfapi["Storefront API"]
        caapi["Customer Account API<br/>+ hosted sign-in"]
        admin["Admin API"]
        checkout["Hosted checkout<br/>checkout.houseofmornii.com"]
        devstore["Dev store<br/>dev-hom.myshopify.com"]
    end

    browser -- "pages, JS, CSS" --> siteW
    browser -- "catalogue, cart<br/>(public token)" --> sfapi
    browser -- "sign-in, account data<br/>(HttpOnly cookie)" --> custW
    browser -- "enquiry form" --> enqW
    browser -- "challenge" --> turn
    browser -- "Proceed to checkout" --> checkout

    custW --> sessKV
    custW -- "OAuth PKCE, tokens,<br/>GraphQL passthrough" --> caapi

    enqW --> rateKV
    enqW -- verify token --> turn
    enqW --> mail

    admin -- "webhooks (HMAC)" --> autoW
    autoW -- "products, collections,<br/>orders (read)" --> admin
    autoW --> r2
    autoW --> idxKV

    syncW -- "read prod catalogue,<br/>write dev catalogue" --> admin
    syncW -.-> devstore
```

Build time also talks to Shopify: the Vite plugin in
`src/lib/shopify/brand-head.ts` reads the Brand settings and bakes the tab icon
and sharing image into `index.html`.

---

## 3. Data flows

### 3a. Browse, cart and checkout

```mermaid
sequenceDiagram
    actor S as Shopper
    participant B as Browser (SPA)
    participant W as prod-hom Worker
    participant SF as Storefront API
    participant C as customer-session Worker
    participant CO as Shopify checkout

    S->>B: open houseofmornii.com
    B->>W: GET / (and assets)
    W-->>B: index.html + JS (security headers from _headers)
    B->>SF: products / collections (TanStack Query cache)
    SF-->>B: catalogue JSON
    S->>B: Add to cart
    B->>SF: cartCreate / cartLinesAdd
    SF-->>B: cart + checkoutUrl (cart id kept in localStorage)
    B->>C: GET /api/customer/session
    alt signed in
        C-->>B: 200 → checkout link gets sso=silent
    else not signed in
        C-->>B: 401 → plain checkout link
    end
    S->>CO: Proceed to checkout (leaves the site)
    CO-->>S: payment, order confirmation
    Note over CO: The Order now exists only in Shopify.<br/>It reaches R2 at the next nightly archive.
```

### 3b. Customer sign-in (Customer Account API)

Customer tokens never reach the browser
([ADR 0002](./adr/0002-customer-tokens-live-in-a-separate-worker.md)).

```mermaid
sequenceDiagram
    actor S as Shopper
    participant B as Browser
    participant C as customer-session Worker
    participant KV as KV SESSIONS
    participant SH as Shopify hosted sign-in

    S->>B: Sign in
    B->>C: GET /api/customer/sign-in?return_to=/account
    C->>KV: save state, PKCE verifier, nonce (10 min)
    C-->>B: 302 to Shopify + sign-in cookie
    B->>SH: email + one-time code
    SH-->>B: 302 /api/customer/callback?code=…
    B->>C: callback
    C->>SH: exchange code (PKCE) for tokens
    C->>KV: save session (30 days, reset when the token is refreshed)
    C-->>B: 302 return_to + HttpOnly session cookie
    B->>C: POST /api/customer/graphql (account pages)
    C->>SH: Customer Account API with the stored token
```

### 3c. Enquiries

```mermaid
flowchart LR
    form["Enquiry form<br/>(product page / Book a styling)"] -- "POST JSON + Turnstile token" --> w["enquiry Worker"]
    w --> o{"origin ok?"}
    o -- no --> f403["403"]
    o -- yes --> v{"fields valid?"}
    v -- no --> f400["400 + field messages"]
    v -- yes --> r{"under 5 per IP<br/>per 10 min? (KV)"}
    r -- no --> f429["429"]
    r -- yes --> t{"Turnstile ok?"}
    t -- no --> f403
    t -- yes --> m["send_email → contact@houseofmornii.com"] --> ok["200"]
```

### 3d. Nightly jobs (UTC)

```mermaid
flowchart TB
    subgraph c2["02:00 — catalog-sync (dev only)"]
        p1["read products + collections<br/>from the production store"] --> d1["upsert into the dev store by handle<br/>(no orders or customers)"]
    end

    subgraph c3["03:00 — shopify-automation-worker backup"]
        direction TB
        s1["1. snapshot products + collections"] --> r1[("R2 backups/YYYY-MM-DD/")]
        o1["2. orders updated since the KV cursor<br/>(oldest first, ≤ 25 pages)"] --> r2[("R2 orders/archive/YYYY-MM.json")]
        r2 --> r3[("R2 reports/accounting/<br/>YYYY-MM-orders.csv<br/>YYYY-MM-line-items.csv")]
        o1 --> k1[("KV orders-archive-cursor")]
        x1["3. prune backups/ older than 90 days"] -.-> r1
        s1 & o1 & x1 --> k2[("KV latest-backup")]
    end
```

Details: [08 — Shopify Automation Worker](./08-shopify-automation-worker.md#backup-export).

---

## 4. Where data lives

```mermaid
flowchart LR
    subgraph shopify["Shopify (system of record)"]
        prod["Products, collections"]
        ord["Orders, payments, refunds"]
        cust["Customers, addresses"]
        pol["Policies, Brand settings"]
    end

    subgraph cfData["Cloudflare (ours)"]
        snap[("R2 backups/<br/>catalogue snapshots<br/>kept 90 days")]
        arch[("R2 orders/archive/<br/>orders by month<br/>kept indefinitely")]
        rep[("R2 reports/accounting/<br/>monthly CSVs<br/>kept indefinitely")]
        sess[("KV SESSIONS<br/>customer tokens, 30 days<br/>after the last token refresh")]
        rate[("KV RATE<br/>enquiry counters, 10 min")]
    end

    subgraph browserData["Shopper's browser"]
        ls[("localStorage<br/>cart id")]
        ck[("HttpOnly cookie<br/>session id")]
    end

    prod --> snap
    ord --> arch --> rep
    cust -. "customer id, city, province,<br/>postcode, country only" .-> arch
```

Personal data held outside Shopify: the order archive keeps the Shopify customer
id and the shipping city, province, postcode and country (for tax reporting). It
keeps no email, name, phone or street address. KV `SESSIONS` holds Customer
Account API tokens for signed-in shoppers. Both must be covered by the privacy
policy and by any deletion request.

---

## 5. Delivery pipeline

```mermaid
flowchart TB
    feat["feature branch"] -- merge --> dev["dev branch"]

    subgraph devRun["push to dev"]
        direction TB
        g1["lint · type-check (app + Workers) · unit tests"] --> b1["build"] --> d1["deploy dev-hom"] --> e1["full end-to-end suite<br/>against dev.houseofmornii.com"]
        g2["lint · type-check · unit tests"] --> w1["deploy dev Workers"]
    end

    dev --> devRun
    e1 -- "green run recorded<br/>for this tree" --> gate{"require-dev-green:<br/>same tree passed on dev?"}
    dev -- "merge (only proven builds)" --> main["main branch"]
    main --> gate
    gate -- no --> stop["refuse to deploy"]
    gate -- yes --> prodRun

    subgraph prodRun["push to main"]
        direction TB
        b2["lint · type-check · unit tests · build"] --> d2["deploy prod-hom"] --> e2["read-only end-to-end tier<br/>against houseofmornii.com"]
        w2["deploy production Workers"]
    end
```

Workflows: `.github/workflows/deploy-site.yml` (storefront + end-to-end) and
`.github/workflows/deploy.yml` (Workers). The gate script is
`.github/scripts/require-dev-green.sh`.

---

## 6. Environments

| | dev | production |
|---|---|---|
| Branch | `dev` | `main` |
| Site | dev.houseofmornii.com (`dev-hom`) | houseofmornii.com (`prod-hom`) |
| Shopify store | `dev-hom.myshopify.com` | `2svzqt-hg.myshopify.com` |
| Checkout | checkout-dev.houseofmornii.com | checkout.houseofmornii.com |
| Enquiries go to | test inbox | contact@houseofmornii.com |
| Catalogue | copied nightly from production | source of truth |
| End-to-end tests | full suite, places real test Orders | read-only tier only |
| Backups | `shopify-backups-dev` | `shopify-backups-production` |

Known production gap at the time of writing: `wrangler.customer-session.toml`
has `CLIENT_ID = "SET_ME"` for production, so Customer sign-in will not work on
houseofmornii.com until the production Customer Account API client id is set.

---

## Why Mermaid

Mermaid is free, lives in the repository as text, shows changes in pull-request
diffs, and renders on GitHub with no build step. Alternatives, if the diagrams
outgrow it:

- **[D2](https://d2lang.com)** (free, open source): nicer automatic layouts, but
  needs a CLI to render to SVG and GitHub does not display it inline.
- **[Structurizr DSL](https://structurizr.com)** (free CLI and Lite): one model of
  the system, many generated C4 views. Worth it if the system grows a lot more
  services.
- **[Excalidraw](https://excalidraw.com) / [draw.io](https://www.drawio.com)**
  (free): hand-drawn or freeform pictures for presentations. Not diffable, so
  they drift from the code; keep them for slides, not as the reference.
