import { test, expect, type Page } from '@playwright/test'
import { TEST_PRODUCTS } from '../support/test-products'

// Collections: /collections lists them (CollectionsPage), each opens /collections/:handle with its
// Products (CollectionPage), and an unknown or hidden test Collection reads as not found.

const collectionLinks = (page: Page) => page.getByTestId('collection-card').getByRole('link')

async function openCollections(page: Page) {
  await page.goto('/collections')
  await expect(page.getByRole('heading', { level: 1, name: 'Collections' })).toBeVisible()
  await expect(collectionLinks(page).first()).toBeVisible({ timeout: 20_000 })
}

test.describe('Collections', () => {
  test('a Collection opens with its title, its Products and a count that matches them', async ({ page }) => {
    await openCollections(page)
    const titles = (await collectionLinks(page).allInnerTexts()).map((t) => t.trim())

    // Open Collections in list order until one has Products (some may be empty while the store fills up).
    let opened: string | null = null
    for (const title of titles.slice(0, 8)) {
      await openCollections(page)
      await collectionLinks(page).filter({ hasText: title }).first().click()
      await expect(page).toHaveURL(/\/collections\/[^/?#]+$/)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(title, { timeout: 20_000 })
      const count = page.getByText(/^\d+ products$/)
      await expect(count).toBeVisible()
      const n = Number((await count.innerText()).split(' ')[0])
      if (n > 0) {
        await expect(page.getByTestId('product-card')).toHaveCount(n)
        opened = title
        break
      }
    }
    expect(opened, `none of ${titles.slice(0, 8).join(', ')} has Products`).not.toBeNull()

    // The breadcrumb names the Collection and leads back to the list.
    const crumbs = page.getByRole('navigation', { name: 'breadcrumb' })
    await expect(crumbs.getByRole('link', { name: 'Collections' })).toHaveAttribute('href', '/collections')
    await expect(crumbs).toContainText(opened!)

    // A card in the Collection opens its Product.
    const card = page.getByTestId('product-card').first()
    const productTitle = (await card.innerText()).trim()
    await card.click()
    await expect(page).toHaveURL(/\/products\/[^/?#]+/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(productTitle, { timeout: 20_000 })
  })

  test('an unknown Collection says it was not found and links back to the list', async ({ page }) => {
    await page.goto('/collections/no-such-collection-e2e')
    await expect(page.getByRole('heading', { level: 1, name: 'Collection not found' })).toBeVisible({ timeout: 20_000 })
    await expect(page.getByTestId('product-card')).toHaveCount(0)
    await page.getByRole('link', { name: 'Browse the collections' }).click()
    await expect(page).toHaveURL(/\/collections$/)
    await expect(collectionLinks(page).first()).toBeVisible({ timeout: 20_000 })
  })

  test('Shoppers never see the test Products or test Collections', async ({ page }) => {
    // Every journey starts with test items shown (playwright.config.ts); a Shopper has no switch.
    await page.addInitScript(() => localStorage.removeItem('hom-show-test-items'))

    await openCollections(page)
    const titles = (await collectionLinks(page).allInnerTexts()).map((t) => t.trim())
    expect(titles.length).toBeGreaterThan(0)
    expect(titles.filter((t) => /^test\b/i.test(t) || t === 'Home page')).toEqual([])

    await page.goto('/shop')
    await expect(page.getByTestId('product-card').first()).toBeVisible({ timeout: 20_000 })
    const products = (await page.getByTestId('product-card').allInnerTexts()).map((t) => t.trim())
    expect(products).not.toContain(TEST_PRODUCTS.oneVariant.title)
    expect(products).not.toContain(TEST_PRODUCTS.twoVariants.title)
  })
})
