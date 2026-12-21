// Test items that stay in the store but never show to Shoppers.
//
// The end-to-end journeys need the hom-e2e test Products in the store (e2e/support/test-products.ts
// recreates and republishes them on every run), so they are hidden here rather than unpublished.
// Shopify's default "Home page" Collection (handle `frontpage`) and any Collection whose handle or
// title starts with "test" are hidden the same way. Nothing is deleted: a Product page still opens
// from its address, and the e2e suite turns the switch below on to see everything.

/** The tag every e2e test Product carries. */
export const TEST_PRODUCT_TAG = 'hom-e2e'

/** localStorage key; '1' shows test items in listings (the e2e suite sets it in playwright.config.ts). */
export const SHOW_TEST_ITEMS_KEY = 'hom-show-test-items'

const HIDDEN_COLLECTION_HANDLES = new Set(['frontpage'])

export function showTestItems(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(SHOW_TEST_ITEMS_KEY) === '1'
  } catch {
    return false
  }
}

/** True for a test Product a Shopper should not see in a listing. */
export function isHiddenProduct(product: { tags: string[] }, show = showTestItems()): boolean {
  return !show && product.tags.includes(TEST_PRODUCT_TAG)
}

/** True for a test or Shopify-default Collection a Shopper should not see. */
export function isHiddenCollection(collection: { handle: string; title: string }, show = showTestItems()): boolean {
  if (show) return false
  const handle = collection.handle.toLowerCase()
  return HIDDEN_COLLECTION_HANDLES.has(handle) || handle.startsWith('test') || /^test\b/i.test(collection.title.trim())
}
