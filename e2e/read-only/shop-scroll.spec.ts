import { test, expect } from '@playwright/test'
import { openShop } from '../support/pick'

// Cards far down the Shop used to wait their place in the list × 0.12s before showing (about 3s for
// the 27th), and their photos were whole phone photos. These checks keep scrolling quick.

test.describe('Shop while scrolling', () => {
  test('the last card shows soon after it scrolls into view', async ({ page }) => {
    await openShop(page)
    const last = page.getByTestId('product-card').last()
    // The motion wrapper around the card: link > h3 > text block > card > wrapper.
    const wrapper = last.locator('xpath=../../../..')
    await last.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
    const start = Date.now()
    await expect
      .poll(() => wrapper.evaluate((el) => Number(getComputedStyle(el).opacity)), { timeout: 2_000, intervals: [50] })
      .toBeGreaterThan(0.95)
    const shownAfter = Date.now() - start
    test.info().annotations.push({ type: 'last card shown after (ms)', description: String(shownAfter) })
  })

  test('card photos are square, sized copies that load near the screen', async ({ page }) => {
    await openShop(page)
    const last = page.getByTestId('product-card').last()
    const photo = last.locator('xpath=../../..').locator('img[data-photo]').first()
    test.skip((await photo.count()) === 0, 'The last card has no photo')
    await last.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
    await expect
      .poll(() => photo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0), { timeout: 8_000 })
      .toBe(true)
    const { src, natural } = await photo.evaluate((img: HTMLImageElement) => ({ src: img.currentSrc, natural: img.naturalWidth }))
    expect(src).toContain('crop=center')
    expect(natural).toBeLessThanOrEqual(1000)
    test.info().annotations.push({ type: 'last card photo', description: `${natural}px wide: ${new URL(src).search}` })
  })
})
