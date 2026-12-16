import { describe, it, expect } from 'vitest'
import { fixtureProductSummaries } from '@/test/fixtures/catalog-fixtures'
import type { ProductSummary } from '@/lib/shopify'
import { pickCollectionPieces } from './collections'

const base = fixtureProductSummaries[0]
const piece = (handle: string, title: string): ProductSummary => ({ ...base, handle, title })

describe('pickCollectionPieces', () => {
  it('puts a piece under the collection its title names, and never shows one piece twice', () => {
    const products = [piece('hariali', 'Hariali Earrings'), piece('noor-set', 'Noor Collar Choker Set'), piece('zara', 'Zara Earrings')]
    const [noor, rang, heer] = pickCollectionPieces(products)
    expect(noor?.handle).toBe('noor-set')
    expect(rang?.handle).toBe('hariali')
    expect(heer?.handle).toBe('zara')
  })

  it('leaves a collection empty when the catalog runs out', () => {
    expect(pickCollectionPieces([piece('a', 'A')])).toEqual([expect.objectContaining({ handle: 'a' }), undefined, undefined])
  })
})
