import { test, expect, type Page } from '@playwright/test'
import { openShop } from '../support/pick'
import { TEST_PRODUCTS } from '../support/test-products'

// Search (src/components/SearchBar.tsx): the header's magnifier opens a palette that asks Shopify
// for matching Products once 2 or more characters are typed; choosing a result opens its page.

async function openSearch(page: Page) {
  // The header has one magnifier per layout; only one is visible at a time.
  await page.getByRole('button', { name: /Search products/ }).filter({ visible: true }).first().click()
  // cmdk replaces the field's own id and label, so find it by cmdk's attribute.
  const field = page.locator('[cmdk-input]')
  await expect(field).toBeVisible()
  return field
}

const testTitles = new Set<string>([TEST_PRODUCTS.oneVariant.title, TEST_PRODUCTS.twoVariants.title])

/** A real Product's title, read from the Shop page, so the search runs against what Shopify really has. */
async function aRealProductTitle(page: Page): Promise<string> {
  await openShop(page)
  const titles = (await page.getByTestId('product-card').allInnerTexts()).map((t) => t.trim())
  const title = titles.find((t) => t.length >= 3 && !testTitles.has(t))
  if (!title) throw new Error('No real Product on the Shop page to search for')
  return title
}

test.describe('Search', () => {
  test('finds a Product by its title, and choosing it opens that Product', async ({ page }) => {
    const title = await aRealProductTitle(page)
    const field = await openSearch(page)

    await field.fill(title)
    const result = page.getByRole('option').filter({ hasText: title }).first()
    await expect(result).toBeVisible({ timeout: 15_000 })
    // Each result shows a price, like the cards do.
    await expect(result).toContainText(/\$\d|Price on request/)

    await result.click()
    await expect(page).toHaveURL(/\/products\/[^/?#]+/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title)
    await expect(field).toBeHidden()
  })

  test('says so when nothing matches, and asks for 2 characters before searching', async ({ page }) => {
    await page.goto('/')
    const field = await openSearch(page)

    await field.fill('q')
    await expect(page.getByText('Type at least 2 characters to search.')).toBeVisible()
    await expect(page.getByRole('option')).toHaveCount(0)

    await field.fill('zqxjvwk nothing matches this')
    await expect(page.getByText('No products found.')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByRole('option')).toHaveCount(0)
  })
})
