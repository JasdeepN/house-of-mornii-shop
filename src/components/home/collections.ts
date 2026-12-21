import type { CollectionSummary, ProductSummary } from '@/lib/shopify'

export const COLLECTIONS = [
  { name: 'Noor', meaning: 'Light', text: 'Clear stones in warm gold-tone, for the quiet end of the celebration.' },
  { name: 'Rang', meaning: 'Colour', text: 'Gold-tone filigree, coloured drops and pearl for reception and sangeet nights.' },
  { name: 'Heer', meaning: 'Bridal', text: 'Moonlight-soft pearls and clear stones, styled fully as a bride will wear them.' },
]

/**
 * Matches each named collection to a catalog piece: one whose title carries the collection's name
 * if there is one, otherwise the next piece not yet used, so no piece shows under two names.
 */
export function pickCollectionPieces(products: ProductSummary[]): (ProductSummary | undefined)[] {
  const used = new Set<string>()
  const named = COLLECTIONS.map((c) => {
    const match = products.find((p) => !used.has(p.handle) && p.title.toLowerCase().includes(c.name.toLowerCase()))
    if (match) used.add(match.handle)
    return match
  })
  return named.map((match) => {
    if (match) return match
    const next = products.find((p) => !used.has(p.handle))
    if (next) used.add(next.handle)
    return next
  })
}

/** The store's Collection with this name (title, ignoring case), so its card links to the real Collection page. */
export function findNamedCollection(name: string, collections: CollectionSummary[]): CollectionSummary | undefined {
  const wanted = name.trim().toLowerCase()
  return collections.find((c) => c.title.trim().toLowerCase() === wanted)
}
