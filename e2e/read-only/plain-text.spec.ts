import { test, expect, type Locator } from '@playwright/test'

// Clicking plain text used to show a text cursor. Text now reads as text only: an arrow pointer,
// no caret and no selection on click (`body` in src/index.scss). Links and fields keep theirs.

const style = (el: Locator) =>
  el.evaluate((node) => {
    const s = getComputedStyle(node)
    return { cursor: s.cursor, caret: s.caretColor, select: s.userSelect || s.webkitUserSelect }
  })

test.describe('Plain text', () => {
  test('clicking text shows no text cursor, caret or selection', async ({ page }) => {
    await page.goto('/')
    const text = page.locator('main p').filter({ hasText: /\w{4,}/ }).first()
    await expect(text).toBeVisible()
    const s = await style(text)
    expect(s.cursor).toBe('default')
    expect(s.caret).toBe('rgba(0, 0, 0, 0)')
    expect(s.select).toBe('none')

    await text.click({ clickCount: 2 })
    expect(await page.evaluate(() => String(window.getSelection() ?? ''))).toBe('')

    const link = page.locator('main a[href]').first()
    expect((await style(link)).cursor).toBe('pointer')
  })

  test('the search field keeps its caret and text selection', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: /Search products/ }).filter({ visible: true }).first().click()
    // cmdk replaces the field's own id and label, so find it by cmdk's attribute.
    const field = page.locator('[cmdk-input]')
    await expect(field).toBeVisible()
    const s = await style(field)
    expect(s.caret).not.toBe('rgba(0, 0, 0, 0)')
    expect(s.select).not.toBe('none')
    expect(s.cursor).not.toBe('default')
  })
})
