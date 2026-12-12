import { describe, it, expect, vi, beforeEach } from 'vitest'
import { adminAccessToken, clearAdminTokenCache, hasAdminCredentials } from './admin-auth'

const DOMAIN = 'test-store.myshopify.com'
const CLIENT = { domain: DOMAIN, clientId: 'client-id', clientSecret: 'client-secret' }

function tokenResponse(token: string, expiresIn = 86_399): Response {
  return new Response(JSON.stringify({ access_token: token, scope: 'read_products', expires_in: expiresIn }), { status: 200 })
}

beforeEach(() => {
  vi.restoreAllMocks()
  clearAdminTokenCache()
})

describe('hasAdminCredentials', () => {
  it('accepts a permanent token or a client ID with its secret', () => {
    expect(hasAdminCredentials({ domain: DOMAIN, accessToken: 'shpat_x' })).toBe(true)
    expect(hasAdminCredentials(CLIENT)).toBe(true)
  })

  it('rejects a missing domain, or a client ID without its secret', () => {
    expect(hasAdminCredentials({ domain: '', accessToken: 'shpat_x' })).toBe(false)
    expect(hasAdminCredentials({ domain: DOMAIN, clientId: 'client-id' })).toBe(false)
    expect(hasAdminCredentials({ domain: DOMAIN })).toBe(false)
  })
})

describe('adminAccessToken', () => {
  it('uses the permanent token without a request', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    expect(await adminAccessToken({ ...CLIENT, accessToken: 'shpat_x' })).toBe('shpat_x')
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('exchanges the client credentials with the store', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(tokenResponse('exchanged'))

    expect(await adminAccessToken(CLIENT)).toBe('exchanged')

    const [url, init] = fetchSpy.mock.calls[0]
    expect(url).toBe(`https://${DOMAIN}/admin/oauth/access_token`)
    expect((init as RequestInit).method).toBe('POST')
    const body = new URLSearchParams(String((init as RequestInit).body))
    expect(Object.fromEntries(body)).toEqual({
      grant_type: 'client_credentials',
      client_id: 'client-id',
      client_secret: 'client-secret',
    })
  })

  it('reuses the token until 5 minutes before it expires', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(tokenResponse('first', 3600))
      .mockResolvedValueOnce(tokenResponse('second', 3600))
    const start = 1_000_000

    expect(await adminAccessToken(CLIENT, start)).toBe('first')
    expect(await adminAccessToken(CLIENT, start + 54 * 60_000)).toBe('first')
    expect(fetchSpy).toHaveBeenCalledTimes(1)

    expect(await adminAccessToken(CLIENT, start + 56 * 60_000)).toBe('second')
    expect(fetchSpy).toHaveBeenCalledTimes(2)
  })

  it("names Shopify's error code when the exchange is refused", async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ error: 'shop_not_permitted', error_description: 'Client credentials cannot be performed on this shop.' }), {
        status: 400,
      }),
    )
    await expect(adminAccessToken(CLIENT)).rejects.toThrow(
      `Admin token request for ${DOMAIN} failed with status 400: shop_not_permitted`,
    )
  })

  it('keeps an unexpected error body out of the message', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ error: 'Something <b>odd</b>' }), { status: 401 }))
    await expect(adminAccessToken(CLIENT)).rejects.toThrow(/failed with status 401$/)
  })

  it('throws when no credentials are set', async () => {
    await expect(adminAccessToken({ domain: DOMAIN })).rejects.toThrow(`No Admin API credentials for ${DOMAIN}`)
  })
})
