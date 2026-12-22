import { test, expect } from '@playwright/test'

/**
 * Response headers of the deployed storefront (E2E_BASE_URL, default
 * https://dev.houseofmornii.com). The site is the Vite build served as
 * Cloudflare Worker static assets, and these headers come from
 * public/_headers, so each test fails if a header there is dropped or weakened.
 */

/** CSP directive name -> its source list, e.g. 'object-src' -> ["'none'"]. */
function cspDirectives(csp: string): Map<string, string[]> {
  const directives = new Map<string, string[]>()
  for (const part of csp.split(';')) {
    const [name, ...sources] = part.trim().split(/\s+/)
    if (name) directives.set(name.toLowerCase(), sources)
  }
  return directives
}

test.describe('Security Headers', () => {
  test('has HSTS header', async ({ page }) => {
    const response = await page.goto('/')
    const hsts = response?.headers()['strict-transport-security']

    expect(hsts, 'Strict-Transport-Security header').toBeTruthy()
    expect(hsts).toContain('max-age=31536000')
    expect(hsts).toContain('includeSubDomains')
  })

  test('has CSP header', async ({ page }) => {
    const response = await page.goto('/')
    const csp = response?.headers()['content-security-policy']

    expect(csp, 'Content-Security-Policy header').toBeTruthy()
    const directives = cspDirectives(csp!)
    expect(directives.get('object-src')).toEqual(["'none'"])
    expect(directives.get('frame-ancestors')).toEqual(["'none'"])
    expect(directives.get('base-uri')).toEqual(["'self'"])
    // The Storefront API (cart, products) and Turnstile on the enquiry form.
    expect(directives.get('connect-src')).toContain('https://*.myshopify.com')
    expect(directives.get('script-src')).toContain('https://challenges.cloudflare.com')
  })

  test('blocks framing via X-Frame-Options', async ({ page }) => {
    const response = await page.goto('/')
    const headers = response?.headers()
    expect(headers?.['x-frame-options']).toBe('DENY')
  })

  test('prevents MIME sniffing via X-Content-Type-Options', async ({ page }) => {
    const response = await page.goto('/')
    const headers = response?.headers()
    expect(headers?.['x-content-type-options']).toBe('nosniff')
  })

  test('sets Referrer-Policy', async ({ page }) => {
    const response = await page.goto('/')
    const headers = response?.headers()
    expect(headers?.['referrer-policy']).toBe('strict-origin-when-cross-origin')
  })

  test('sets Permissions-Policy', async ({ page }) => {
    const response = await page.goto('/')
    const headers = response?.headers()
    expect(headers?.['permissions-policy']).toContain('camera=()')
    expect(headers?.['permissions-policy']).toContain('microphone=()')
  })

  test('static assets have long cache control', async ({ page }) => {
    // The HTML must not be cached as immutable, or a deploy would never reach returning shoppers.
    const htmlResponse = await page.goto('/')
    expect(htmlResponse?.headers()['cache-control'] ?? '').not.toContain('immutable')

    // Hashed build assets under /assets/ are cached for a year.
    const src = await page.locator('script[src*="/assets/"]').first().getAttribute('src')
    expect(src, 'a script loaded from /assets/').toBeTruthy()
    const asset = await page.request.get(new URL(src!, page.url()).toString())
    expect(asset.ok()).toBe(true)
    const cacheControl = asset.headers()['cache-control'] ?? ''
    expect(cacheControl).toContain('max-age=31536000')
    expect(cacheControl).toContain('immutable')
  })
})
