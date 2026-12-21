import { test, expect } from '@playwright/test'
import { isDevTarget } from '../support/env'

// The dev store banner (src/devtools) is built into dev only. On production it must not exist at all.
test.describe('dev store banner', () => {
  test('shows on dev, pinned above the header, and is absent everywhere else', async ({ page }) => {
    await page.goto('/shop', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('product-card').first()).toBeVisible({ timeout: 20_000 })
    const banner = page.locator('[data-dev-store-banner]')

    if (!isDevTarget()) {
      await expect(banner).toHaveCount(0)
      return
    }

    await expect(banner).toBeVisible()
    await expect(banner).toContainText('Dev store.')
    // Scroll well past the logo row (instantly: the page scrolls smoothly otherwise). The banner stays at the
    // top and the header's teal bar sticks right under it.
    await page.evaluate(() => window.scrollTo({ top: 2000, behavior: 'instant' }))
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(500)
    const bannerBox = (await banner.boundingBox())!
    expect(Math.round(bannerBox.y)).toBe(0)
    await expect
      .poll(async () => Math.abs(Math.round((await page.getByRole('banner').boundingBox())!.y - bannerBox.height)))
      .toBeLessThanOrEqual(1)
  })

  test('on dev, the highlight button lists problems beside the outlines and turns off again', async ({ page }) => {
    test.skip(!isDevTarget(), 'The banner exists only on dev')
    await page.goto('/shop', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('product-card').first()).toBeVisible({ timeout: 20_000 })

    await page.getByRole('button', { name: 'Highlight problems' }).click()
    const panel = page.getByRole('complementary', { name: 'Problems on this page' })
    await expect(panel.getByRole('heading')).toContainText('on this page')
    const outlined = await page.locator('[data-dev-problem]').count()
    const listed = await panel.getByRole('listitem').count()
    expect(listed).toBeGreaterThanOrEqual(outlined)

    await panel.getByRole('button', { name: 'Close' }).click()
    await expect(panel).toHaveCount(0)
    await expect(page.locator('[data-dev-problem]')).toHaveCount(0)
  })
})
