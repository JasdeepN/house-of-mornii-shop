// workers/shopify-proxy.test.ts — Vitest coverage for the Shopify Automation
// Worker: HMAC verification, removed-route not-found, webhook dispatch logging,
// and backup snapshot key/serialization shape.

import { describe, it, expect, vi, beforeEach } from 'vitest'
import worker, { runScheduledBackup, sendBackupAlert, type WorkerEnv } from './shopify-proxy'
import { verifyShopifyWebhook, dispatchWebhookTopic } from './webhook'
import { BACKUP_RESOURCES } from './backup-queries'
import { clearAdminTokenCache } from './admin-auth'
import { EmailMessage } from 'cloudflare:email'

const WEBHOOK_SECRET = 'test-webhook-secret'
const ADMIN_TOKEN = 'test-admin-token'
const STORE_DOMAIN = 'test-store.myshopify.com'

function baseEnv(overrides: Partial<WorkerEnv> = {}): WorkerEnv {
  return {
    SHOPIFY_ADMIN_ACCESS_TOKEN: ADMIN_TOKEN,
    SHOPIFY_WEBHOOK_SECRET: WEBHOOK_SECRET,
    SHOPIFY_STORE_DOMAIN: STORE_DOMAIN,
    ...overrides,
  }
}

/** Compute a valid base64 HMAC-SHA256 signature for test payloads. */
async function signBody(secret: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body))
  const bytes = new Uint8Array(signature)
  let binary = ''
  for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i])
  return btoa(binary)
}

describe('POST /api/shopify/admin — removed route', () => {
  it('gets the router not-found response', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const request = new Request('https://worker.example/api/shopify/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'query { products(first: 1) { nodes { id } } }' }),
    })

    const response = await worker.fetch(request, baseEnv())
    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'Not found' })
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})

describe('verifyShopifyWebhook (HMAC)', () => {
  const body = JSON.stringify({ id: 12345, email: 'buyer@example.com' })

  it('accepts a valid signature', async () => {
    const signature = await signBody(WEBHOOK_SECRET, body)
    const result = await verifyShopifyWebhook(body, signature, WEBHOOK_SECRET)
    expect(result).toBe(true)
  })

  it('rejects when secret is not configured', async () => {
    const signature = await signBody(WEBHOOK_SECRET, body)
    const result = await verifyShopifyWebhook(body, signature, undefined)
    expect(result).toBe(false)
  })

  it('rejects a signature computed with the wrong secret', async () => {
    const signature = await signBody('wrong-secret', body)
    const result = await verifyShopifyWebhook(body, signature, WEBHOOK_SECRET)
    expect(result).toBe(false)
  })
})

describe('POST /api/shopify/webhook route', () => {
  it('returns 401 for invalid HMAC', async () => {
    const body = JSON.stringify({ id: 1 })
    const request = new Request('https://worker.example/api/shopify/webhook', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Hmac-Sha256': 'bogus==',
        'X-Shopify-Topic': 'orders/create',
      },
      body,
    })

    const response = await worker.fetch(request, baseEnv())
    expect(response.status).toBe(401)
  })

  it('returns 401 when signature header is missing', async () => {
    const body = JSON.stringify({ id: 1 })
    const request = new Request('https://worker.example/api/shopify/webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Shopify-Topic': 'orders/create' },
      body,
    })

    const response = await worker.fetch(request, baseEnv())
    expect(response.status).toBe(401)
  })

  it('returns 200 and dispatches on valid orders/create webhook', async () => {
    const body = JSON.stringify({ id: 999, email: 'buyer@example.com' })
    const signature = await signBody(WEBHOOK_SECRET, body)

    const request = new Request('https://worker.example/api/shopify/webhook', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Hmac-Sha256': signature,
        'X-Shopify-Topic': 'orders/create',
      },
      body,
    })

    const response = await worker.fetch(request, baseEnv())
    expect(response.status).toBe(200)
    const data = await response.json()
    expect(data.ok).toBe(true)
  })
})

describe('dispatchWebhookTopic', () => {
  it('logs a structured event per topic with the identifying id, and flags unknown topics', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
    logSpy.mockClear()

    expect(await dispatchWebhookTopic('orders/create', { id: 999 })).toEqual({ topic: 'orders/create', handled: true })
    expect(await dispatchWebhookTopic('inventory_levels/update', { inventory_item_id: 42, available: 10 }))
      .toEqual({ topic: 'inventory_levels/update', handled: true })
    expect(await dispatchWebhookTopic('unknown/topic', {})).toEqual({ topic: 'unknown/topic', handled: false })

    const events = logSpy.mock.calls.map(([line]) => JSON.parse(String(line)))
    expect(events).toContainEqual(
      expect.objectContaining({ level: 'info', event: 'webhook.orders_create', topic: 'orders/create', orderId: 999 })
    )
    expect(events).toContainEqual(
      expect.objectContaining({
        level: 'info',
        event: 'webhook.inventory_levels_update',
        topic: 'inventory_levels/update',
        inventoryItemId: 42,
      })
    )
    expect(events).toContainEqual(
      expect.objectContaining({ level: 'info', event: 'webhook.unhandled_topic', topic: 'unknown/topic' })
    )
    logSpy.mockRestore()
  })
})

describe('runScheduledBackup', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('snapshots each resource, archives orders, and updates the KV index', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      new Response(
        JSON.stringify({
          data: {
            products: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [{ id: 'p1' }] },
            collections: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [{ id: 'c1' }] },
            orders: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [] },
          },
        }),
        { status: 200 }
      )
    )

    const r2Put = vi.fn().mockResolvedValue(undefined)
    const kvPut = vi.fn().mockResolvedValue(undefined)

    const env = baseEnv({
      SHOPIFY_BACKUPS: { put: r2Put },
      BACKUP_INDEX: { put: kvPut },
    })

    const summary = await runScheduledBackup(env)

    expect(summary).not.toBeNull()
    expect(summary?.keys).toHaveLength(BACKUP_RESOURCES.length)
    for (const resource of BACKUP_RESOURCES) {
      expect(summary?.keys.some((k) => k.endsWith(`${resource}.json`))).toBe(true)
      expect(summary?.counts[resource]).toBe(1)
    }
    expect(r2Put).toHaveBeenCalledTimes(BACKUP_RESOURCES.length)
    expect(summary?.orders).toMatchObject({ ordersFetched: 0 })
    expect(kvPut).toHaveBeenCalledWith('latest-backup', expect.stringContaining('"keys"'))

    // Verify snapshot key shape: backups/<ISO-date>/<resource>.json
    const [firstKey] = r2Put.mock.calls[0]
    expect(firstKey).toMatch(/^backups\/\d{4}-\d{2}-\d{2}\/\w+\.json$/)
  })

  it('returns null, logs and emails when no Admin credentials are set', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const send = vi.fn().mockResolvedValue(undefined)
    const env = baseEnv({
      SHOPIFY_ADMIN_ACCESS_TOKEN: undefined,
      SHOPIFY_BACKUPS: { put: vi.fn() },
      ALERT_EMAIL: { send },
      ALERT_TO: 'alerts@example.com',
    })

    const summary = await runScheduledBackup(env)

    expect(summary).toBeNull()
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(errorSpy).toHaveBeenCalledWith(expect.stringMatching(/backup\.failed.*"phase":"setup"/))
    expect(send).toHaveBeenCalledTimes(1)
    expect(decodeBody((send.mock.calls[0][0] as EmailMessage).raw)).toContain('SHOPIFY_CLIENT_ID and SHOPIFY_CLIENT_SECRET')
  })

  it('returns null and logs when R2 binding missing', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const env = baseEnv({ SHOPIFY_BACKUPS: undefined })
    const summary = await runScheduledBackup(env)
    expect(summary).toBeNull()
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringMatching(/backup\.failed.*"phase":"setup","message":"The SHOPIFY_BACKUPS R2 binding is missing"/)
    )
  })

  it('returns null and logs structured error on partial failure', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('network down'))

    const env = baseEnv({
      SHOPIFY_BACKUPS: { put: vi.fn() },
      BACKUP_INDEX: { put: vi.fn() },
    })

    const summary = await runScheduledBackup(env)
    expect(summary).toBeNull()
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('backup.failed'))
  })
})

describe('runScheduledBackup with client credentials', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    clearAdminTokenCache()
  })

  it('exchanges the client ID and secret once and sends the token on every Admin call', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (String(url).endsWith('/admin/oauth/access_token')) {
        return new Response(JSON.stringify({ access_token: 'exchanged-token', expires_in: 86399 }), { status: 200 })
      }
      return new Response(
        JSON.stringify({
          data: {
            products: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [] },
            collections: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [] },
            orders: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [] },
          },
        }),
        { status: 200 }
      )
    })
    const env = baseEnv({
      SHOPIFY_ADMIN_ACCESS_TOKEN: undefined,
      SHOPIFY_CLIENT_ID: 'client-id',
      SHOPIFY_CLIENT_SECRET: 'client-secret',
      SHOPIFY_BACKUPS: { put: vi.fn().mockResolvedValue(undefined) },
      BACKUP_INDEX: { put: vi.fn() },
    })

    const summary = await runScheduledBackup(env)

    expect(summary).not.toBeNull()
    const urls = fetchSpy.mock.calls.map(([url]) => String(url))
    expect(urls.filter((url) => url.endsWith('/admin/oauth/access_token'))).toHaveLength(1)
    const graphqlCalls = fetchSpy.mock.calls.filter(([url]) => String(url).endsWith('/graphql.json'))
    expect(graphqlCalls.length).toBeGreaterThan(1)
    for (const [, init] of graphqlCalls) {
      expect((init as RequestInit).headers).toMatchObject({ 'X-Shopify-Access-Token': 'exchanged-token' })
    }
  })

  it('reports a refused exchange in every phase that needs the Admin API', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ error: 'app_not_installed' }), { status: 400 })
    )
    const send = vi.fn().mockResolvedValue(undefined)
    const env = baseEnv({
      SHOPIFY_ADMIN_ACCESS_TOKEN: undefined,
      SHOPIFY_CLIENT_ID: 'client-id',
      SHOPIFY_CLIENT_SECRET: 'client-secret',
      SHOPIFY_BACKUPS: { put: vi.fn(), list: vi.fn().mockResolvedValue({ objects: [], truncated: false }), delete: vi.fn() },
      ALERT_EMAIL: { send },
      ALERT_TO: 'alerts@example.com',
    })

    expect(await runScheduledBackup(env)).toBeNull()

    expect(errorSpy).toHaveBeenCalledWith(expect.stringMatching(/backup\.failed.*"phase":"snapshots".*"phase":"orders"/))
    const body = decodeBody((send.mock.calls[0][0] as EmailMessage).raw)
    expect(body).toContain(`- snapshots: Admin token request for ${STORE_DOMAIN} failed with status 400: app_not_installed`)
    expect(body).not.toContain('client-secret')
  })
})

describe('sendBackupAlert', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('emails the store, the date, each failed phase and what was written', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const send = vi.fn().mockResolvedValue(undefined)
    const env = baseEnv({ ALERT_EMAIL: { send }, ALERT_TO: 'alerts@example.com' })

    const sent = await sendBackupAlert(
      env,
      '2026-12-13',
      [{ phase: 'orders', message: 'Admin API request failed with status 503' }],
      ['backups/2026-12-13/products.json'],
      new Date('2026-12-13T03:00:05Z')
    )

    expect(sent).toBe(true)
    const message = send.mock.calls[0][0] as EmailMessage
    expect(message.from).toBe('alerts@notify.houseofmornii.com')
    expect(message.to).toBe('alerts@example.com')
    expect(message.raw).toContain(`Subject: Backup failed: ${STORE_DOMAIN} 2026-12-13`)
    expect(message.raw).toContain('To: <alerts@example.com>')
    const body = decodeBody(message.raw)
    expect(body).toContain(`The nightly backup of ${STORE_DOMAIN} failed on 2026-12-13 (UTC).`)
    expect(body).toContain('- orders: Admin API request failed with status 503')
    expect(body).toContain('Written before the failure: backups/2026-12-13/products.json')
  })

  it('logs and skips when the alert binding is not configured', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(await sendBackupAlert(baseEnv(), '2026-12-13', [{ phase: 'prune', message: 'x' }], [])).toBe(false)
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('backup.alert_not_configured'))
  })

  it('logs a failed send instead of throwing', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const env = baseEnv({ ALERT_EMAIL: { send: vi.fn().mockRejectedValue(new Error('E_RECIPIENT_NOT_ALLOWED')) }, ALERT_TO: 'a@example.com' })
    expect(await sendBackupAlert(env, '2026-12-13', [{ phase: 'prune', message: 'x' }], [])).toBe(false)
    expect(errorSpy).toHaveBeenCalledWith(expect.stringMatching(/backup\.alert_failed.*E_RECIPIENT_NOT_ALLOWED/))
  })
})

describe('runScheduledBackup phases', () => {
  it('still archives orders when the product snapshot fails, then reports the failure', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'log').mockImplementation(() => {})
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
      const { query } = JSON.parse(String((init as RequestInit).body)) as { query: string }
      if (query.includes('BackupProducts')) return new Response('nope', { status: 500 })
      const order = {
        id: 'gid://shopify/Order/1', name: '#1', createdAt: '2026-12-01T10:00:00Z', processedAt: '2026-12-01T10:00:00Z',
        updatedAt: '2026-12-01T10:00:00Z', cancelledAt: null, cancelReason: null, test: false, sourceName: 'web',
        currencyCode: 'CAD', taxesIncluded: false, displayFinancialStatus: 'PAID', displayFulfillmentStatus: 'FULFILLED',
        discountCodes: [], tags: [], subtotalPriceSet: null, totalDiscountsSet: null,
        totalShippingPriceSet: { shopMoney: { amount: '0.00', currencyCode: 'CAD' } }, totalTaxSet: null,
        totalPriceSet: { shopMoney: { amount: '10.00', currencyCode: 'CAD' } },
        totalRefundedSet: { shopMoney: { amount: '0.00', currencyCode: 'CAD' } },
        taxLines: [], refunds: [], shippingAddress: null, customer: null,
        lineItems: { pageInfo: { hasNextPage: false }, nodes: [] },
      }
      return new Response(
        JSON.stringify({ data: { orders: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [order] } } }),
        { status: 200 },
      )
    })
    const r2Put = vi.fn().mockResolvedValue(undefined)
    const env = baseEnv({ SHOPIFY_BACKUPS: { put: r2Put }, BACKUP_INDEX: { put: vi.fn() } })

    const summary = await runScheduledBackup(env)

    expect(summary).toBeNull()
    expect(r2Put).toHaveBeenCalledWith('orders/archive/2026-12.json', expect.stringContaining('#1'), expect.anything())
    expect(errorSpy).toHaveBeenCalledWith(expect.stringMatching(/backup\.failed.*"phase":"snapshots"/))
  })
})

describe('scheduled() handler', () => {
  it('invokes the backup exporter', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({ data: { products: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [] } } }),
        { status: 200 }
      )
    )
    const r2Put = vi.fn().mockResolvedValue(undefined)
    const env = baseEnv({ SHOPIFY_BACKUPS: { put: r2Put }, BACKUP_INDEX: { put: vi.fn() } })

    await worker.scheduled({}, env)
    expect(r2Put).toHaveBeenCalled()
  })
})

describe('webhook secret', () => {
  it("falls back to the app's client secret when SHOPIFY_WEBHOOK_SECRET is unset", async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const body = JSON.stringify({ id: 1 })
    const request = new Request('https://worker.example/api/shopify/webhook', {
      method: 'POST',
      headers: {
        'X-Shopify-Hmac-Sha256': await signBody('client-secret', body),
        'X-Shopify-Topic': 'orders/create',
      },
      body,
    })

    const response = await worker.fetch(request, baseEnv({ SHOPIFY_WEBHOOK_SECRET: undefined, SHOPIFY_CLIENT_SECRET: 'client-secret' }))

    expect(response.status).toBe(200)
  })
})

/** The decoded text body of a raw message from workers/mail.ts. */
function decodeBody(raw: string): string {
  const encoded = raw.split('\r\n\r\n')[1].replace(/\r\n/g, '')
  return new TextDecoder().decode(Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0)))
}
