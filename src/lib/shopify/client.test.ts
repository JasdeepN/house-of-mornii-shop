import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

describe('STOREFRONT_MODE and IS_CONFIGURED', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('throws when env vars are empty (no demo mode)', async () => {
    vi.stubEnv('VITE_SHOPIFY_STORE_DOMAIN', '')
    vi.stubEnv('VITE_SHOPIFY_STOREFRONT_TOKEN', '')
    await expect(import('./client')).rejects.toThrow(
      'VITE_SHOPIFY_STORE_DOMAIN is not set',
    )
  })

  it('throws when domain is CHANGE_ME placeholder', async () => {
    vi.stubEnv('VITE_SHOPIFY_STORE_DOMAIN', 'CHANGE_ME')
    vi.stubEnv('VITE_SHOPIFY_STOREFRONT_TOKEN', 'some-token')
    await expect(import('./client')).rejects.toThrow(
      'still set to placeholder value: CHANGE_ME',
    )
  })

  it('throws when domain is the example placeholder', async () => {
    vi.stubEnv('VITE_SHOPIFY_STORE_DOMAIN', 'your-store.myshopify.com')
    vi.stubEnv('VITE_SHOPIFY_STOREFRONT_TOKEN', 'some-token')
    await expect(import('./client')).rejects.toThrow(
      'still set to placeholder value: your-store.myshopify.com',
    )
  })

  it('throws when domain is set but token is absent', async () => {
    vi.stubEnv('VITE_SHOPIFY_STORE_DOMAIN', 'test-store.myshopify.com')
    vi.stubEnv('VITE_SHOPIFY_STOREFRONT_TOKEN', '')
    await expect(import('./client')).rejects.toThrow(
      'VITE_SHOPIFY_STOREFRONT_TOKEN is not set',
    )
  })

  it('returns token mode when both domain and token are present', async () => {
    vi.stubEnv('VITE_SHOPIFY_STORE_DOMAIN', 'test-store.myshopify.com')
    vi.stubEnv('VITE_SHOPIFY_STOREFRONT_TOKEN', 'shpat_abc123')
    const { IS_CONFIGURED, STOREFRONT_MODE } = await import('./client')
    expect(IS_CONFIGURED).toBe(true)
    expect(STOREFRONT_MODE).toBe('token')
  })
})

describe('shopifyFetch', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('sends the query and variables to the Storefront client and returns response.data', async () => {
    vi.stubEnv('VITE_SHOPIFY_STORE_DOMAIN', 'test-store.myshopify.com')
    vi.stubEnv('VITE_SHOPIFY_STOREFRONT_TOKEN', 'test-token-123')

    const mockRequest = vi.fn().mockResolvedValue({
      data: { shop: { name: 'Test' } },
      extensions: { cost: 1 },
    })
    vi.doMock('./sdk-client', () => ({
      storefrontClient: { request: mockRequest },
      IS_SDK_CONFIGURED: true,
    }))

    const { shopifyFetch } = await import('./client')
    const query = 'query Shop($handle: String!) { shop { name } }'
    const result = await shopifyFetch(query, { handle: 'ring', first: 4 })

    expect(mockRequest).toHaveBeenCalledTimes(1)
    expect(mockRequest).toHaveBeenCalledWith(query, { variables: { handle: 'ring', first: 4 } })
    expect(result).toEqual({ shop: { name: 'Test' } })
  })

  it('throws StorefrontError with not_found on GraphQL errors containing "not found" (SDK)', async () => {
    vi.stubEnv('VITE_SHOPIFY_STORE_DOMAIN', 'test-store.myshopify.com')
    vi.stubEnv('VITE_SHOPIFY_STOREFRONT_TOKEN', 'test-token-123')

    const mockRequest = vi.fn().mockResolvedValue({
      errors: {
        graphQLErrors: [{ message: 'Field not found' }],
      },
    })
    vi.doMock('./sdk-client', () => ({
      storefrontClient: { request: mockRequest },
      IS_SDK_CONFIGURED: true,
    }))

    const { shopifyFetch, StorefrontError } = await import('./client')
    const err: any = await shopifyFetch('{ badQuery }').catch((e: any) => e)
    expect(err).toBeInstanceOf(StorefrontError)
    // "Field not found" contains "not found" so category is 'not_found'
    expect(err.category).toBe('not_found')
    expect(err.message).toContain('Field not found')
  })

  it('throws StorefrontError with query_error on GraphQL errors without "not found" (SDK)', async () => {
    vi.stubEnv('VITE_SHOPIFY_STORE_DOMAIN', 'test-store.myshopify.com')
    vi.stubEnv('VITE_SHOPIFY_STOREFRONT_TOKEN', 'test-token-123')

    const mockRequest = vi.fn().mockResolvedValue({
      errors: {
        graphQLErrors: [{ message: 'Internal server error' }],
      },
    })
    vi.doMock('./sdk-client', () => ({
      storefrontClient: { request: mockRequest },
      IS_SDK_CONFIGURED: true,
    }))

    const { shopifyFetch, StorefrontError } = await import('./client')
    const err: any = await shopifyFetch('{ badQuery }').catch((e: any) => e)
    expect(err).toBeInstanceOf(StorefrontError)
    expect(err.category).toBe('query_error')
    expect(err.message).toContain('Internal server error')
    // A GraphQL error is the query's fault, so it is not retried
    expect(mockRequest).toHaveBeenCalledTimes(1)
  })

  it('retries on network error (TypeError)', async () => {
    vi.stubEnv('VITE_SHOPIFY_STORE_DOMAIN', 'test-store.myshopify.com')
    vi.stubEnv('VITE_SHOPIFY_STOREFRONT_TOKEN', 'test-token-123')

    let callCount = 0
    const mockRequest = vi.fn().mockImplementation(async () => {
      callCount++
      if (callCount < 2) throw new TypeError('Network error')
      return { data: { shop: { name: 'Retried' } } }
    })
    vi.doMock('./sdk-client', () => ({
      storefrontClient: { request: mockRequest },
      IS_SDK_CONFIGURED: true,
    }))

    const { shopifyFetch } = await import('./client')
    const result = await shopifyFetch('{ shop { name } }')
    expect(result).toEqual({ shop: { name: 'Retried' } })
    expect(callCount).toBe(2)
  })
})

