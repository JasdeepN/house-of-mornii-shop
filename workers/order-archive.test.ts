import { describe, it, expect, vi } from 'vitest'
import {
  runOrderArchive,
  ordersToCsv,
  lineItemsToCsv,
  archiveKey,
  ordersCsvKey,
  lineItemsCsvKey,
  ORDER_CURSOR_KEY,
  MAX_ORDER_PAGES_PER_RUN,
  type ArchivedOrder,
  type FetchOrdersPage,
} from './order-archive'
import { pruneSnapshots } from './shopify-proxy'

// ─── Fakes ───────────────────────────────────────────────────────────────────

class MemoryR2 {
  store = new Map<string, string>()
  async put(key: string, value: string) {
    this.store.set(key, value)
  }
  async get(key: string) {
    const v = this.store.get(key)
    return v === undefined ? null : { text: async () => v }
  }
  async list({ prefix = '', cursor }: { prefix?: string; cursor?: string }) {
    // Two keys per page, to exercise pagination.
    const keys = [...this.store.keys()].filter((k) => k.startsWith(prefix)).sort()
    const start = cursor ? Number(cursor) : 0
    const page = keys.slice(start, start + 2)
    const truncated = start + 2 < keys.length
    return { objects: page.map((key) => ({ key })), truncated, cursor: truncated ? String(start + 2) : undefined }
  }
  async delete(keys: string | string[]) {
    for (const k of Array.isArray(keys) ? keys : [keys]) this.store.delete(k)
  }
}

class MemoryKV {
  store = new Map<string, string>()
  async get(key: string) {
    return this.store.get(key) ?? null
  }
  async put(key: string, value: string) {
    this.store.set(key, value)
  }
}

const money = (amount: string) => ({ shopMoney: { amount, currencyCode: 'CAD' } })

function order(id: string, createdAt: string, updatedAt: string, overrides: Partial<ArchivedOrder> = {}): ArchivedOrder {
  return {
    id: `gid://shopify/Order/${id}`,
    name: `#${id}`,
    createdAt,
    processedAt: createdAt,
    updatedAt,
    cancelledAt: null,
    cancelReason: null,
    test: false,
    sourceName: 'web',
    currencyCode: 'CAD',
    taxesIncluded: false,
    displayFinancialStatus: 'PAID',
    displayFulfillmentStatus: 'FULFILLED',
    discountCodes: [],
    tags: [],
    subtotalPriceSet: money('100.00'),
    totalDiscountsSet: money('0.00'),
    totalShippingPriceSet: money('10.00'),
    totalTaxSet: money('14.30'),
    totalPriceSet: money('124.30'),
    totalRefundedSet: money('0.00'),
    taxLines: [{ title: 'HST', rate: 0.13, priceSet: money('14.30') }],
    refunds: [],
    shippingAddress: { city: 'Toronto', provinceCode: 'ON', zip: 'M5V 1A1', countryCodeV2: 'CA' },
    customer: { id: 'gid://shopify/Customer/9' },
    lineItems: {
      pageInfo: { hasNextPage: false },
      nodes: [
        {
          id: `gid://shopify/LineItem/${id}1`,
          name: 'Aria Pendant',
          sku: 'ARIA-1',
          vendor: 'House of Mornii',
          quantity: 1,
          currentQuantity: 1,
          originalUnitPriceSet: money('100.00'),
          totalDiscountSet: money('0.00'),
          discountedTotalSet: money('100.00'),
          variant: { id: 'gid://shopify/ProductVariant/1' },
          product: { id: 'gid://shopify/Product/1' },
        },
      ],
    },
    ...overrides,
  }
}

/** Serves `orders` in pages of `size`, as the Admin API would. */
function pagedFetch(orders: ArchivedOrder[], size = 4): FetchOrdersPage & ReturnType<typeof vi.fn> {
  return vi.fn(async (_query: string, vars: { first: number; after: string | null; query: string | null }) => {
    const start = vars.after ? Number(vars.after) : 0
    const nodes = orders.slice(start, start + size)
    const hasNextPage = start + size < orders.length
    return { data: { orders: { pageInfo: { hasNextPage, endCursor: hasNextPage ? String(start + size) : null }, nodes } } }
  }) as unknown as FetchOrdersPage & ReturnType<typeof vi.fn>
}

// ─── runOrderArchive ─────────────────────────────────────────────────────────

describe('runOrderArchive', () => {
  it('archives every visible order by month on the first run and saves the cursor', async () => {
    const r2 = new MemoryR2()
    const kv = new MemoryKV()
    const fetchPage = pagedFetch([
      order('1', '2026-11-30T23:00:00Z', '2026-11-30T23:05:00Z'),
      order('2', '2026-12-01T01:00:00Z', '2026-12-01T01:05:00Z'),
    ])

    const summary = await runOrderArchive(r2, kv, fetchPage)

    expect(fetchPage.mock.calls[0][1].query).toBeNull()
    expect(summary).toMatchObject({ ordersFetched: 2, monthsUpdated: ['2026-11', '2026-12'], backlogRemaining: false })
    expect(Object.keys(JSON.parse(r2.store.get(archiveKey('2026-11'))!))).toEqual(['gid://shopify/Order/1'])
    expect(Object.keys(JSON.parse(r2.store.get(archiveKey('2026-12'))!))).toEqual(['gid://shopify/Order/2'])
    expect(r2.store.get(ordersCsvKey('2026-12'))).toContain('#2')
    expect(r2.store.get(lineItemsCsvKey('2026-12'))).toContain('ARIA-1')
    expect(kv.store.get(ORDER_CURSOR_KEY)).toBe('2026-12-01T01:05:00Z')
  })

  it('fetches only orders updated since the cursor and merges them into the month', async () => {
    const r2 = new MemoryR2()
    const kv = new MemoryKV()
    await runOrderArchive(r2, kv, pagedFetch([
      order('1', '2026-12-01T10:00:00Z', '2026-12-01T10:00:00Z'),
      order('2', '2026-12-02T10:00:00Z', '2026-12-02T10:00:00Z'),
    ]))

    // Order 1 is refunded later; order 3 is new.
    const refunded = order('1', '2026-12-01T10:00:00Z', '2026-12-05T09:00:00Z', {
      displayFinancialStatus: 'REFUNDED',
      totalRefundedSet: money('124.30'),
    })
    const fetchPage = pagedFetch([refunded, order('3', '2026-12-05T08:00:00Z', '2026-12-05T08:00:00Z')])
    await runOrderArchive(r2, kv, fetchPage)

    expect(fetchPage.mock.calls[0][1].query).toBe("updated_at:>='2026-12-02T10:00:00Z'")
    const archive = JSON.parse(r2.store.get(archiveKey('2026-12'))!)
    expect(Object.keys(archive).sort()).toEqual(['gid://shopify/Order/1', 'gid://shopify/Order/2', 'gid://shopify/Order/3'])
    expect(archive['gid://shopify/Order/1'].displayFinancialStatus).toBe('REFUNDED')
    // The month's CSV is rebuilt from the whole archive, refund included.
    const csv = r2.store.get(ordersCsvKey('2026-12'))!
    expect(csv.split('\r\n').filter(Boolean)).toHaveLength(4) // header + 3 orders
    expect(csv).toMatch(/#1,.*REFUNDED.*,124\.30,124\.30,0\.00,/)
  })

  it('never replaces a newer archived copy with an older one', async () => {
    const r2 = new MemoryR2()
    const newer = order('1', '2026-12-01T10:00:00Z', '2026-12-09T00:00:00Z', { displayFinancialStatus: 'REFUNDED' })
    await r2.put(archiveKey('2026-12'), JSON.stringify({ [newer.id]: newer }))

    await runOrderArchive(r2, new MemoryKV(), pagedFetch([order('1', '2026-12-01T10:00:00Z', '2026-12-01T10:00:00Z')]))

    expect(JSON.parse(r2.store.get(archiveKey('2026-12'))!)[newer.id].displayFinancialStatus).toBe('REFUNDED')
  })

  it('stops at the page cap and reports the backlog for the next run', async () => {
    const many = Array.from({ length: MAX_ORDER_PAGES_PER_RUN * 4 + 3 }, (_, i) => {
      const t = new Date(Date.UTC(2026, 11, 1, 0, i)).toISOString()
      return order(String(i), t, t)
    })
    const kv = new MemoryKV()
    const fetchPage = pagedFetch(many)

    const summary = await runOrderArchive(new MemoryR2(), kv, fetchPage)

    expect(fetchPage).toHaveBeenCalledTimes(MAX_ORDER_PAGES_PER_RUN)
    expect(summary.ordersFetched).toBe(MAX_ORDER_PAGES_PER_RUN * 4)
    expect(summary.backlogRemaining).toBe(true)
    expect(kv.store.get(ORDER_CURSOR_KEY)).toBe(many[MAX_ORDER_PAGES_PER_RUN * 4 - 1].updatedAt)
  })

  it('keeps what it fetched when a later page fails, and reports the error', async () => {
    const r2 = new MemoryR2()
    const kv = new MemoryKV()
    const first = order('1', '2026-12-01T10:00:00Z', '2026-12-01T10:00:00Z')
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({ data: { orders: { pageInfo: { hasNextPage: true, endCursor: 'c1' }, nodes: [first] } } })
      .mockResolvedValueOnce({ errors: [{ message: 'Throttled' }] })

    const summary = await runOrderArchive(r2, kv, fetchPage)

    expect(summary.error).toContain('Throttled')
    expect(summary.backlogRemaining).toBe(false)
    expect(JSON.parse(r2.store.get(archiveKey('2026-12'))!)[first.id]).toBeDefined()
    expect(kv.store.get(ORDER_CURSOR_KEY)).toBe(first.updatedAt)
  })

  it('leaves the cursor alone when nothing changed', async () => {
    const kv = new MemoryKV()
    await kv.put(ORDER_CURSOR_KEY, '2026-12-01T00:00:00Z')
    const r2 = new MemoryR2()

    const summary = await runOrderArchive(r2, kv, pagedFetch([]))

    expect(summary).toMatchObject({ ordersFetched: 0, monthsUpdated: [], cursor: '2026-12-01T00:00:00Z' })
    expect(r2.store.size).toBe(0)
  })
})

// ─── CSV ─────────────────────────────────────────────────────────────────────

describe('accounting CSVs', () => {
  it('computes net after refunds in cents and flags truncated line items', () => {
    const o = order('7', '2026-12-01T10:00:00Z', '2026-12-01T10:00:00Z', {
      totalPriceSet: money('0.30'),
      totalRefundedSet: money('0.10'),
      lineItems: { pageInfo: { hasNextPage: true }, nodes: [] },
    })
    const [header, row] = ordersToCsv([o]).split('\r\n')
    const cells = Object.fromEntries(header.split(',').map((h, i) => [h, row.split(',')[i]]))
    expect(cells.net_after_refunds).toBe('0.20')
    expect(cells.line_items_truncated).toBe('true')
  })

  it('quotes commas and neutralises spreadsheet formulas but keeps negative numbers', () => {
    const o = order('8', '2026-12-01T10:00:00Z', '2026-12-01T10:00:00Z')
    o.lineItems.nodes[0].name = 'Ring, "gold"'
    o.lineItems.nodes[0].sku = '=HYPERLINK("http://evil")'
    o.lineItems.nodes[0].totalDiscountSet = money('-5.00')
    const csv = lineItemsToCsv([o])
    expect(csv).toContain('"Ring, ""gold"""')
    expect(csv).toContain(`"'=HYPERLINK(""http://evil"")"`)
    expect(csv).toContain(',-5.00,')
  })

  it('contains no customer email, name or street address', () => {
    const csv = ordersToCsv([order('9', '2026-12-01T10:00:00Z', '2026-12-01T10:00:00Z')])
    expect(csv.split('\r\n')[0]).not.toMatch(/email|first_name|last_name|address1|phone/)
    expect(csv).toContain('ON')
  })
})

// ─── Retention ───────────────────────────────────────────────────────────────

describe('pruneSnapshots', () => {
  it('deletes only daily snapshots older than the window, never the archive or reports', async () => {
    const r2 = new MemoryR2()
    for (const key of [
      'backups/2026-08-01/products.json',
      'backups/2026-08-01/collections.json',
      'backups/2026-09-12/products.json',
      'backups/2026-09-13/products.json',
      'backups/2026-12-11/products.json',
      'orders/archive/2020-01.json',
      'reports/accounting/2020-01-orders.csv',
    ]) {
      await r2.put(key, '[]')
    }

    const deleted = await pruneSnapshots(r2, 90, new Date('2026-12-12T03:00:00Z'))

    expect(deleted).toBe(3) // cutoff is 2026-09-13: older days go, the cutoff day stays
    expect([...r2.store.keys()].sort()).toEqual([
      'backups/2026-09-13/products.json',
      'backups/2026-12-11/products.json',
      'orders/archive/2020-01.json',
      'reports/accounting/2020-01-orders.csv',
    ])
  })
})
