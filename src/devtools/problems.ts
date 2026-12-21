// Finds what to flag on the current page and where it sits. Used by DevStoreBanner.
import type { QueryClient } from '@tanstack/react-query'
import type { CollectionSummary, Product, ProductSummary } from '@/lib/shopify'
import { DEV_STORE_MARKER } from './marker'
import {
  collectionFindings,
  pageFindings,
  productCardFindings,
  productPageFindings,
  type Finding,
  type FindingKind,
} from './findings'

/** localStorage key that keeps the highlights on across page loads. */
export const HIGHLIGHT_KEY = 'hom-dev-highlight'

export interface Problem extends Finding {
  /** Number shown on the page and in the list. */
  n: number
  /** The Product or Collection it is about, or "This page". */
  where: string
  el: Element | null
}

export interface Box {
  n: number
  kind: FindingKind
  top: number
  left: number
  width: number
  height: number
}

// ─── What the Catalog queries already loaded ─────────────────────────────────

interface Loaded {
  products: Map<string, ProductSummary>
  collections: Map<string, CollectionSummary>
}

function loaded(client: QueryClient): Loaded {
  const products = new Map<string, ProductSummary>()
  const collections = new Map<string, CollectionSummary>()
  const cache = client.getQueryCache()
  for (const q of cache.findAll({ queryKey: ['product-listing'] })) {
    const data = q.state.data as { pages?: { products?: ProductSummary[]; collection?: CollectionSummary | null }[] } | undefined
    for (const page of data?.pages ?? []) {
      for (const p of page.products ?? []) products.set(p.handle, p)
      if (page.collection) collections.set(page.collection.handle, page.collection)
    }
  }
  for (const q of cache.findAll({ queryKey: ['collections'] })) {
    for (const c of (q.state.data as CollectionSummary[] | undefined) ?? []) collections.set(c.handle, c)
  }
  return { products, collections }
}

const ORDER: Record<FindingKind, number> = { wrong: 0, missing: 1, sample: 2 }

/** Everything to flag on the current page, numbered top to bottom. */
export function collectProblems(client: QueryClient, pathname: string, doc: Document = document): Problem[] {
  const skip = (el: Element) => !!el.closest(`[${DEV_STORE_MARKER}], [data-dev-panel]`)
  const { products, collections } = loaded(client)
  const found: Omit<Problem, 'n'>[] = []
  const main = doc.querySelector('main') ?? doc.body

  // Product page: photo findings on the gallery, the rest on the title, price and details beside it.
  const productPage = pathname.match(/^\/products\/([^/]+)/)
  if (productPage) {
    const product = client.getQueryData<Product | null>(['product', decodeURIComponent(productPage[1])])
    if (product) {
      const info = main.querySelector('h1')?.parentElement?.parentElement ?? main.querySelector('h1')
      const photos = info?.previousElementSibling ?? info
      for (const f of productPageFindings(product)) {
        found.push({ ...f, where: product.title, el: f.area === 'photos' ? photos : info })
      }
    }
  }

  // Collection page: its photo and description, on the heading.
  const collectionPage = pathname.match(/^\/collections\/([^/]+)/)
  if (collectionPage) {
    const c = collections.get(decodeURIComponent(collectionPage[1]))
    if (c) for (const f of collectionFindings(c)) found.push({ ...f, where: c.title, el: main.querySelector('h1') })
  }

  // Product cards, wherever they are (listings, Home, the pairing on a Product page).
  for (const link of main.querySelectorAll('a[data-testid="product-card"]')) {
    const handle = (link.getAttribute('href') ?? '').match(/^\/products\/([^/?#]+)/)?.[1]
    const p = handle ? products.get(decodeURIComponent(handle)) : undefined
    if (!p) continue
    const card = link.closest('.group') ?? link
    for (const f of productCardFindings(p)) found.push({ ...f, where: p.title, el: card })
  }

  for (const card of main.querySelectorAll('[data-testid="collection-card"]')) {
    const handle = (card.querySelector('a[href^="/collections/"]')?.getAttribute('href') ?? '').split('/')[2]
    const c = handle ? collections.get(decodeURIComponent(handle)) : undefined
    if (c) for (const f of collectionFindings(c)) found.push({ ...f, where: c.title, el: card })
  }

  for (const f of pageFindings(doc.body, skip)) found.push({ ...f, where: 'This page' })

  // Top to bottom, then wrong before missing before sample.
  const top = (el: Element | null) => (el ? el.getBoundingClientRect().top : Number.MAX_SAFE_INTEGER)
  const tops = new Map(found.map((f) => [f, top(f.el)]))
  found.sort((a, b) => tops.get(a)! - tops.get(b)! || ORDER[a.kind] - ORDER[b.kind])
  return found.map((f, i) => ({ ...f, n: i + 1 }))
}

