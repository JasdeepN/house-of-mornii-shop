import { afterEach, describe, expect, it } from 'vitest'
import { SHOW_TEST_ITEMS_KEY, TEST_PRODUCT_TAG, isHiddenCollection, isHiddenProduct } from './hidden'

afterEach(() => localStorage.removeItem(SHOW_TEST_ITEMS_KEY))

describe('isHiddenProduct', () => {
  it('hides the e2e test Products and nothing else', () => {
    expect(isHiddenProduct({ tags: [TEST_PRODUCT_TAG] })).toBe(true)
    expect(isHiddenProduct({ tags: ['earrings'] })).toBe(false)
    expect(isHiddenProduct({ tags: [] })).toBe(false)
  })

  it('shows them when the switch is on', () => {
    localStorage.setItem(SHOW_TEST_ITEMS_KEY, '1')
    expect(isHiddenProduct({ tags: [TEST_PRODUCT_TAG] })).toBe(false)
  })
})

describe('isHiddenCollection', () => {
  it("hides Shopify's Home page Collection and test Collections", () => {
    expect(isHiddenCollection({ handle: 'frontpage', title: 'Home page' })).toBe(true)
    expect(isHiddenCollection({ handle: 'test-colleciton', title: 'Test Colleciton' })).toBe(true)
    expect(isHiddenCollection({ handle: 'qa-1', title: 'Test pieces' })).toBe(true)
  })

  it('keeps real Collections, including ones that only contain the word later on', () => {
    for (const c of [
      { handle: 'bridal', title: 'Bridal' },
      { handle: 'noor', title: 'Noor' },
      { handle: 'contest-winners', title: 'Contest winners' },
    ]) {
      expect(isHiddenCollection(c)).toBe(false)
    }
  })

  it('shows them when the switch is on', () => {
    localStorage.setItem(SHOW_TEST_ITEMS_KEY, '1')
    expect(isHiddenCollection({ handle: 'frontpage', title: 'Home page' })).toBe(false)
  })
})
