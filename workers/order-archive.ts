// workers/order-archive.ts — Durable order archive and monthly accounting
// export, run by the nightly Cron in workers/shopify-proxy.ts.
//
// Why not a nightly full export: without the `read_all_orders` scope the Admin
// API only returns the last 60 days of orders, and re-exporting everything each
// night is expensive. Instead each run fetches only the orders updated since the
// previous run (oldest first, resuming from a cursor in KV) and merges them into
// one R2 object per calendar month of order creation:
//
//   orders/archive/YYYY-MM.json              { [orderId]: ArchivedOrder }
//   reports/accounting/YYYY-MM-orders.csv     one row per order
//   reports/accounting/YYYY-MM-line-items.csv one row per line item
//
// An order is captured while Shopify still shows it and is kept for good. A
// month's CSVs are rebuilt whenever one of its orders changes (refunds,
// cancellations), so they always reflect the latest state.
//
// Personal data is kept to what accounting needs: no email, names, phone or
// street address; shipping city/province/postcode/country for tax jurisdiction,
// and the Shopify customer id for repeat-customer reporting.
//
// Months are UTC calendar months of the order's createdAt.

import type { MinimalKVNamespace, MinimalR2Bucket } from './shopify-proxy'

/** Orders per Admin API page. With 25 line items each this keeps the
 * requested query cost well under Shopify's 1,000-point single-query limit. */
export const ORDER_PAGE_SIZE = 4
/** Line items fetched per order; larger orders are flagged, not dropped. */
export const LINE_ITEMS_PER_ORDER = 25
/** Pages per run; a backlog (first run, busy day) continues the next night. */
export const MAX_ORDER_PAGES_PER_RUN = 25
/** KV key holding the updatedAt of the newest order archived so far. */
export const ORDER_CURSOR_KEY = 'orders-archive-cursor'

const MONEY = 'shopMoney { amount currencyCode }'

export const ORDER_ARCHIVE_QUERY = /* GraphQL */ `
  query ArchiveOrders($first: Int!, $after: String, $query: String) {
    orders(first: $first, after: $after, sortKey: UPDATED_AT, query: $query) {
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        id
        name
        createdAt
        processedAt
        updatedAt
        cancelledAt
        cancelReason
        test
        sourceName
        currencyCode
        taxesIncluded
        displayFinancialStatus
        displayFulfillmentStatus
        discountCodes
        tags
        subtotalPriceSet { ${MONEY} }
        totalDiscountsSet { ${MONEY} }
        totalShippingPriceSet { ${MONEY} }
        totalTaxSet { ${MONEY} }
        totalPriceSet { ${MONEY} }
        totalRefundedSet { ${MONEY} }
        taxLines { title rate priceSet { ${MONEY} } }
        refunds(first: 10) { id createdAt totalRefundedSet { ${MONEY} } }
        shippingAddress { city provinceCode zip countryCodeV2 }
        customer { id }
        lineItems(first: ${LINE_ITEMS_PER_ORDER}) {
          pageInfo { hasNextPage }
          nodes {
            id
            name
            sku
            vendor
            quantity
            currentQuantity
            originalUnitPriceSet { ${MONEY} }
            totalDiscountSet { ${MONEY} }
            discountedTotalSet { ${MONEY} }
            variant { id }
            product { id }
          }
        }
      }
    }
  }
`

interface Money {
  shopMoney: { amount: string; currencyCode: string }
}

export interface ArchivedLineItem {
  id: string
  name: string
  sku: string | null
  vendor: string | null
  quantity: number
  currentQuantity: number
  originalUnitPriceSet: Money
  totalDiscountSet: Money
  discountedTotalSet: Money
  variant: { id: string } | null
  product: { id: string } | null
}

export interface ArchivedOrder {
  id: string
  name: string
  createdAt: string
  processedAt: string
  updatedAt: string
  cancelledAt: string | null
  cancelReason: string | null
  test: boolean
  sourceName: string | null
  currencyCode: string
  taxesIncluded: boolean
  displayFinancialStatus: string | null
  displayFulfillmentStatus: string
  discountCodes: string[]
  tags: string[]
  subtotalPriceSet: Money | null
  totalDiscountsSet: Money | null
  totalShippingPriceSet: Money
  totalTaxSet: Money | null
  totalPriceSet: Money
  totalRefundedSet: Money
  taxLines: { title: string; rate: number | null; priceSet: Money }[]
  refunds: { id: string; createdAt: string; totalRefundedSet: Money }[]
  shippingAddress: { city: string | null; provinceCode: string | null; zip: string | null; countryCodeV2: string | null } | null
  customer: { id: string } | null
  lineItems: { pageInfo: { hasNextPage: boolean }; nodes: ArchivedLineItem[] }
}

type OrdersPage = {
  data?: { orders?: { pageInfo: { hasNextPage: boolean; endCursor: string | null }; nodes: ArchivedOrder[] } }
  errors?: unknown
}

export type FetchOrdersPage = (
  query: string,
  variables: { first: number; after: string | null; query: string | null },
) => Promise<OrdersPage>

export interface OrderArchiveSummary {
  ordersFetched: number
  monthsUpdated: string[]
  cursor: string | null
  /** True when the page cap was hit; the rest follows on the next run. */
  backlogRemaining: boolean
  /** Set when fetching stopped early; what was fetched is still archived. */
  error?: string
}

export const archiveKey = (month: string) => `orders/archive/${month}.json`
export const ordersCsvKey = (month: string) => `reports/accounting/${month}-orders.csv`
export const lineItemsCsvKey = (month: string) => `reports/accounting/${month}-line-items.csv`

export function orderMonth(order: Pick<ArchivedOrder, 'createdAt'>): string {
  return order.createdAt.slice(0, 7)
}

/**
 * Fetch orders updated since the stored cursor, merge them into their monthly
 * archive objects, rebuild those months' CSVs, then advance the cursor. The
 * cursor only moves after the archive writes succeed, so a failed run is
 * simply repeated (merging by order id makes that harmless).
 */
export async function runOrderArchive(
  bucket: MinimalR2Bucket,
  kv: MinimalKVNamespace | undefined,
  fetchPage: FetchOrdersPage,
): Promise<OrderArchiveSummary> {
  const since = (await kv?.get?.(ORDER_CURSOR_KEY)) ?? null
  // `>=` so orders sharing the cursor's timestamp are never skipped; re-merging is harmless.
  const search = since ? `updated_at:>='${since}'` : null

  const fetched: ArchivedOrder[] = []
  let after: string | null = null
  let hasNextPage = true
  let pages = 0
  let error: string | undefined

  try {
    while (hasNextPage && pages < MAX_ORDER_PAGES_PER_RUN) {
      const result = await fetchPage(ORDER_ARCHIVE_QUERY, { first: ORDER_PAGE_SIZE, after, query: search })
      if (result.errors) throw new Error(`Admin API errors while archiving orders: ${JSON.stringify(result.errors)}`)
      const connection = result.data?.orders
      if (!connection) throw new Error('Admin API response missing "orders" connection')
      fetched.push(...connection.nodes)
      hasNextPage = connection.pageInfo.hasNextPage
      after = connection.pageInfo.endCursor
      pages++
    }
  } catch (err) {
    error = (err as Error).message
  }

  const byMonth = new Map<string, ArchivedOrder[]>()
  for (const order of fetched) {
    const month = orderMonth(order)
    byMonth.set(month, [...(byMonth.get(month) ?? []), order])
  }

  const monthsUpdated = [...byMonth.keys()].sort()
  for (const month of monthsUpdated) {
    const archive = await readArchive(bucket, month)
    for (const order of byMonth.get(month)!) {
      const existing = archive[order.id]
      // Never let an older copy (from an overlapping page) replace a newer one.
      if (!existing || existing.updatedAt <= order.updatedAt) archive[order.id] = order
    }
    const orders = Object.values(archive).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    await bucket.put(archiveKey(month), JSON.stringify(archive), { httpMetadata: { contentType: 'application/json' } })
    await bucket.put(ordersCsvKey(month), ordersToCsv(orders), { httpMetadata: { contentType: 'text/csv' } })
    await bucket.put(lineItemsCsvKey(month), lineItemsToCsv(orders), { httpMetadata: { contentType: 'text/csv' } })
  }

  const newest = fetched.reduce<string | null>((max, o) => (max === null || o.updatedAt > max ? o.updatedAt : max), since)
  if (kv && newest && newest !== since) await kv.put(ORDER_CURSOR_KEY, newest)

  return {
    ordersFetched: fetched.length,
    monthsUpdated,
    cursor: newest,
    backlogRemaining: !error && hasNextPage,
    ...(error ? { error } : {}),
  }
}

async function readArchive(bucket: MinimalR2Bucket, month: string): Promise<Record<string, ArchivedOrder>> {
  const object = await bucket.get?.(archiveKey(month))
  if (!object) return {}
  return JSON.parse(await object.text()) as Record<string, ArchivedOrder>
}

// ─── CSV ─────────────────────────────────────────────────────────────────────

function csvCell(value: unknown): string {
  const s = value === null || value === undefined ? '' : String(value)
  // Quote when needed; prefix formula-like text so spreadsheets don't execute it.
  const safe = /^[=+\-@\t\r]/.test(s) && !/^-?\d/.test(s) ? `'${s}` : s
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

function csv(header: string[], rows: unknown[][]): string {
  return [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n'
}

const amount = (m: Money | null | undefined) => m?.shopMoney.amount ?? ''

/** Net sales after refunds; string arithmetic in cents avoids float drift. */
function net(total: Money, refunded: Money): string {
  const cents = (s: string) => Math.round(Number(s) * 100)
  return ((cents(total.shopMoney.amount) - cents(refunded.shopMoney.amount)) / 100).toFixed(2)
}

export const ORDER_CSV_HEADER = [
  'order', 'order_id', 'created_at', 'processed_at', 'cancelled_at', 'cancel_reason', 'test',
  'financial_status', 'fulfillment_status', 'currency', 'taxes_included',
  'subtotal', 'discounts', 'shipping', 'tax', 'total', 'refunded', 'net_after_refunds',
  'tax_lines', 'discount_codes', 'ship_country', 'ship_province', 'ship_city', 'ship_postcode',
  'customer_id', 'source', 'line_items_truncated',
]

export function ordersToCsv(orders: ArchivedOrder[]): string {
  return csv(
    ORDER_CSV_HEADER,
    orders.map((o) => [
      o.name, o.id, o.createdAt, o.processedAt, o.cancelledAt, o.cancelReason, o.test,
      o.displayFinancialStatus, o.displayFulfillmentStatus, o.currencyCode, o.taxesIncluded,
      amount(o.subtotalPriceSet), amount(o.totalDiscountsSet), amount(o.totalShippingPriceSet),
      amount(o.totalTaxSet), amount(o.totalPriceSet), amount(o.totalRefundedSet),
      net(o.totalPriceSet, o.totalRefundedSet),
      o.taxLines.map((t) => `${t.title} ${t.rate ?? ''}: ${t.priceSet.shopMoney.amount}`).join('; '),
      o.discountCodes.join('; '),
      o.shippingAddress?.countryCodeV2, o.shippingAddress?.provinceCode, o.shippingAddress?.city, o.shippingAddress?.zip,
      o.customer?.id, o.sourceName, o.lineItems.pageInfo.hasNextPage,
    ]),
  )
}

export const LINE_ITEM_CSV_HEADER = [
  'order', 'order_id', 'created_at', 'line_item_id', 'sku', 'name', 'vendor',
  'quantity', 'current_quantity', 'unit_price', 'discount', 'line_total_after_discounts',
  'currency', 'product_id', 'variant_id',
]

export function lineItemsToCsv(orders: ArchivedOrder[]): string {
  return csv(
    LINE_ITEM_CSV_HEADER,
    orders.flatMap((o) =>
      o.lineItems.nodes.map((li) => [
        o.name, o.id, o.createdAt, li.id, li.sku, li.name, li.vendor,
        li.quantity, li.currentQuantity, amount(li.originalUnitPriceSet), amount(li.totalDiscountSet),
        amount(li.discountedTotalSet), o.currencyCode, li.product?.id, li.variant?.id,
      ]),
    ),
  )
}
