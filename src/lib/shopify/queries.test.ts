import { describe, it, expect } from 'vitest'
import {
  COLLECTION_BY_HANDLE_QUERY,
  PRODUCTS_QUERY,
  PRODUCT_BY_HANDLE_QUERY,
  CART_CREATE_MUTATION,
  CART_QUERY,
  CART_LINES_ADD_MUTATION,
  CART_LINES_UPDATE_MUTATION,
  CART_LINES_REMOVE_MUTATION,
} from './queries'
import { PRODUCT_FIELDS_SELECTION } from './product-fields'

/** Collapses whitespace so matches don't depend on the query's line breaks or indentation. */
const flat = (query: string) => query.replace(/\s+/g, ' ')

describe('queries', () => {
  it('both listing queries page with the cursor, and the Products query passes the search', () => {
    for (const [name, query] of [
      ['PRODUCTS_QUERY', PRODUCTS_QUERY],
      ['COLLECTION_BY_HANDLE_QUERY', COLLECTION_BY_HANDLE_QUERY],
    ] as const) {
      const q = flat(query)
      expect(q, name).toContain('$after: String')
      expect(q, name).toMatch(/products\([^)]*\bafter: \$after\b[^)]*\)/)
      expect(q, name).toContain('pageInfo { hasNextPage endCursor }')
    }
    expect(flat(PRODUCTS_QUERY)).toContain('$query: String')
    expect(flat(PRODUCTS_QUERY)).toMatch(/products\([^)]*\bquery: \$query\b[^)]*\)/)
  })

  it('card fragment carries two Variants with id and availability for quick-add', () => {
    expect(PRODUCTS_QUERY).toMatch(/variants\(first: 2\) \{ edges \{ node \{ id availableForSale \} \} \}/)
  })

  it('the Product page query asks for the detail fields and each option value swatch', () => {
    const q = flat(PRODUCT_BY_HANDLE_QUERY)
    expect(q).toContain(flat(PRODUCT_FIELDS_SELECTION))
    expect(q).toContain('optionValues { name swatch { color image { previewImage { url } } } }')
  })

  it('every Cart query and mutation returns checkoutUrl, and every mutation returns userErrors with message', () => {
    const mutations = {
      CART_CREATE_MUTATION,
      CART_LINES_ADD_MUTATION,
      CART_LINES_UPDATE_MUTATION,
      CART_LINES_REMOVE_MUTATION,
    }
    for (const [name, query] of Object.entries({ CART_QUERY, ...mutations })) {
      expect(flat(query), name).toContain('...CartFields')
      expect(flat(query), name).toContain('checkoutUrl')
    }
    for (const [name, query] of Object.entries(mutations)) {
      expect(flat(query), name).toMatch(/userErrors \{[^}]*\bmessage\b[^}]*\}/)
    }
  })
})
