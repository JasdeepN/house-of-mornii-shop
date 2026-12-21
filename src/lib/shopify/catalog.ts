// The Catalog module's domain shapes and rules: Products, Variants and Collections as pages use them.
// Raw Storefront API shapes (./types) stay inside src/lib/shopify; the hooks in ./hooks map them through here.

import { formatMoney } from './types'
import { isHiddenCollection } from './hidden'
import { toProductSpecs, type ProductSpec } from './product-fields'
import type {
  ShopifyCollection,
  ShopifyImage,
  ShopifyMoney,
  ShopifyOptionValue,
  ShopifyProduct,
  ShopifyProductVariant,
} from './types'

// ─── Domain shapes ────────────────────────────────────────────────────────────

/** The price a Shopper sees for a Product in a listing. */
export interface DisplayPrice {
  /** The lowest Variant price. */
  min: ShopifyMoney
  /** The highest Variant price; equal to `min` when every Variant costs the same. */
  max: ShopifyMoney
  /** True when Variants differ in price; listings then read "From <min>". */
  isRange: boolean
  /** Shopify's compare-at price when it is above `min`, otherwise null. Never the range maximum (#25). */
  compareAt: ShopifyMoney | null
  /** Whole-number percentage from `compareAt` down to `min`; 0 when `compareAt` is null. */
  percentOff: number
}

export interface Variant {
  id: string
  title: string
  availableForSale: boolean
  price: ShopifyMoney
  /** Shopify's compare-at price when it is above `price`, otherwise null. */
  compareAtPrice: ShopifyMoney | null
  selectedOptions: { name: string; value: string }[]
  image: ShopifyImage | null
}

/** A Product as listings and search results show it. */
export interface ProductSummary {
  id: string
  handle: string
  title: string
  description: string
  availableForSale: boolean
  vendor: string
  tags: string[]
  /** Shopify's Product type; '' when unset. */
  productType: string
  featuredImage: ShopifyImage | null
  /** The Product's images in order, else the featured image alone, else []. Listings carry at most two. */
  images: ShopifyImage[]
  price: DisplayPrice
  /** What the quick-add button does; 'on-request' is a Product with no price set (Price on request), which can't be added. */
  quickAdd: { kind: 'add'; variantId: string } | { kind: 'choose' } | { kind: 'sold-out' } | { kind: 'on-request' }
}

/** A Product with everything its page needs. */
/** The colour or picture a merchant set for an option value in Shopify. */
export interface OptionSwatch {
  /** A CSS colour such as `#D4AF37`, or null. */
  color: string | null
  imageUrl: string | null
}

export interface Product extends ProductSummary {
  descriptionHtml: string
  /** `swatches` holds only the values that have one; it is absent or empty when none do. */
  options: { name: string; values: string[]; swatches?: Record<string, OptionSwatch> }[]
  variants: Variant[]
  /** The first Collection the Product belongs to (test Collections skipped), or null. */
  primaryCollection: { handle: string; title: string } | null
  /** Product detail fields the store has a value for (base metal, plating, stones, weight, clasp type), in that order. */
  specs: ProductSpec[]
}

export interface CollectionSummary {
  id: string
  handle: string
  title: string
  description: string
  image: ShopifyImage | null
}

// ─── Sorting ──────────────────────────────────────────────────────────────────

export type ProductSort = 'recommended' | 'newest' | 'price-asc' | 'price-desc' | 'title-asc' | 'title-desc'

/** Sort options in the order listings offer them. */
export const PRODUCT_SORTS: readonly { value: ProductSort; label: string }[] = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'newest', label: 'Newest' },
  { value: 'price-asc', label: 'Price low to high' },
  { value: 'price-desc', label: 'Price high to low' },
  { value: 'title-asc', label: 'Name A\u2013Z' },
  { value: 'title-desc', label: 'Name Z\u2013A' },
]

/** Reads a sort from a URL value; a missing or unknown value (including the retired 'best-selling') is 'recommended'. */
export function parseProductSort(value: string | null | undefined): ProductSort {
  return PRODUCT_SORTS.find((s) => s.value === value)?.value ?? 'recommended'
}

/**
 * Shopify sort arguments for a listing. Recommended is best-selling for all Products and the
 * Collection's own order (COLLECTION_DEFAULT) for a Collection. Product queries take ProductSortKeys
 * (newest is CREATED_AT); Collection queries take ProductCollectionSortKeys (newest is CREATED).
 */
export function shopifySortFor(
  sort: ProductSort,
  target: 'products' | 'collection',
): { sortKey: string; reverse: boolean } {
  switch (sort) {
    case 'recommended':
      return { sortKey: target === 'collection' ? 'COLLECTION_DEFAULT' : 'BEST_SELLING', reverse: false }
    case 'newest':
      return { sortKey: target === 'collection' ? 'CREATED' : 'CREATED_AT', reverse: true }
    case 'price-asc':
      return { sortKey: 'PRICE', reverse: false }
    case 'price-desc':
      return { sortKey: 'PRICE', reverse: true }
    case 'title-asc':
      return { sortKey: 'TITLE', reverse: false }
    case 'title-desc':
      return { sortKey: 'TITLE', reverse: true }
  }
}

// ─── Listing filters ──────────────────────────────────────────────────────────

export interface ListingFilters {
  /** A Product type to show, or null for every type. */
  type: string | null
  /** True hides sold-out Products. */
  hideSoldOut: boolean
  sort: ProductSort
}

/** Reads `type`, `available=1` and `sort` from a page address. */
export function parseListingFilters(params: URLSearchParams): ListingFilters {
  return {
    type: params.get('type') || null,
    hideSoldOut: params.get('available') === '1',
    sort: parseProductSort(params.get('sort')),
  }
}

/**
 * A copy of `params` with these filters written in, defaults left out: no `type` for all types, no
 * `available` unless hiding sold out, no `sort` for recommended. Removes the legacy `reverse` param;
 * keeps every other param.
 */
export function withListingFilters(params: URLSearchParams, filters: ListingFilters): URLSearchParams {
  const next = new URLSearchParams(params)
  next.delete('reverse')
  next.delete('type')
  next.delete('available')
  next.delete('sort')
  if (filters.type) next.set('type', filters.type)
  if (filters.hideSoldOut) next.set('available', '1')
  if (filters.sort !== 'recommended') next.set('sort', filters.sort)
  return next
}

export interface TypeCount {
  type: string
  count: number
}

export interface ListingView {
  /** The Products to show, in listing order. */
  products: ProductSummary[]
  /** Each non-empty Product type among the Products that pass Hide sold out, with its count, A–Z by type. */
  types: TypeCount[]
  /** How many Products pass Hide sold out, across every type (the "All" count). */
  total: number
}

/** What a listing shows for these filters. Sorting is not applied here; the listing arrives sorted. */
export function viewListing(
  products: ProductSummary[],
  filters: Pick<ListingFilters, 'type' | 'hideSoldOut'>,
): ListingView {
  const passing = filters.hideSoldOut ? products.filter((p) => p.availableForSale) : products
  const counts = new Map<string, number>()
  for (const p of passing) {
    if (p.productType) counts.set(p.productType, (counts.get(p.productType) ?? 0) + 1)
  }
  const types = [...counts]
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => a.type.localeCompare(b.type))
  return {
    products: filters.type === null ? passing : passing.filter((p) => p.productType === filters.type),
    types,
    total: passing.length,
  }
}

// ─── Prices and Variants ──────────────────────────────────────────────────────

/** What a Shopper reads in place of a price the store has not set. */
export const PRICE_ON_REQUEST = 'Price on request'

/**
 * True for a price of zero (or less): the store has not set one. Such a piece shows "Price on request" and
 * can't be added to the Bag, so nothing sells for $0.
 */
export function isPriceOnRequest(money: ShopifyMoney): boolean {
  return !(Number(money.amount) > 0)
}

/** True when no Variant of the Product has a price set. */
export function isProductPriceOnRequest(price: DisplayPrice): boolean {
  return isPriceOnRequest(price.max)
}

/** "From $989.87" for a range, "$989.87" otherwise, "Price on request" when no Variant has a price. */
export function formatDisplayPrice(price: DisplayPrice): string {
  if (isProductPriceOnRequest(price)) return PRICE_ON_REQUEST
  const min = formatMoney(price.min)
  return price.isRange ? `From ${min}` : min
}

/** A Variant's price as the Shopper reads it: "$49.00", or "Price on request" when it has none. */
export function formatVariantPrice(price: ShopifyMoney): string {
  return isPriceOnRequest(price) ? PRICE_ON_REQUEST : formatMoney(price)
}

/** The first Variant available for sale, else the first Variant, else null. */
export function defaultVariant(product: Product): Variant | null {
  return product.variants.find((v) => v.availableForSale) ?? product.variants[0] ?? null
}

/**
 * The Variant a Shopper gets by choosing `value` for `optionName` while keeping their other current
 * choices. Falls back to the first Variant with that value when no Variant matches every choice;
 * null when no Variant has that value.
 */
export function variantWithOption(
  product: Product,
  current: Variant | null,
  optionName: string,
  value: string,
): Variant | null {
  const wanted = (current?.selectedOptions ?? [])
    .filter((o) => o.name !== optionName)
    .concat({ name: optionName, value })
  const exact = product.variants.find((v) =>
    wanted.every((w) => v.selectedOptions.some((o) => o.name === w.name && o.value === w.value)),
  )
  if (exact) return exact
  return (
    product.variants.find((v) => v.selectedOptions.some((o) => o.name === optionName && o.value === value)) ?? null
  )
}

// ─── Mapping from Storefront API shapes (internal to src/lib/shopify) ─────────

/** Only a compare-at amount above the base price counts as a sale. */
function above(compareAt: ShopifyMoney | null | undefined, base: ShopifyMoney): ShopifyMoney | null {
  return compareAt && Number(compareAt.amount) > Number(base.amount) ? compareAt : null
}

function toDisplayPrice(raw: ShopifyProduct): DisplayPrice {
  const min = raw.priceRange.minVariantPrice
  const max = raw.priceRange.maxVariantPrice
  const compareAt = isPriceOnRequest(max) ? null : above(raw.compareAtPriceRange?.minVariantPrice, min)
  return {
    min,
    max,
    isRange: Number(max.amount) > Number(min.amount),
    compareAt,
    percentOff: compareAt ? Math.round((1 - Number(min.amount) / Number(compareAt.amount)) * 100) : 0,
  }
}

/** Sold out wins, then Price on request; else a single Variant is added directly; otherwise the Shopper chooses. */
function quickAddFor(
  availableForSale: boolean,
  variants: { id: string }[],
  onRequest: boolean,
): ProductSummary['quickAdd'] {
  if (!availableForSale) return { kind: 'sold-out' }
  if (onRequest) return { kind: 'on-request' }
  if (variants.length === 1) return { kind: 'add', variantId: variants[0].id }
  return { kind: 'choose' }
}

export function toProductSummary(raw: ShopifyProduct): ProductSummary {
  const listed = raw.images?.edges.map((e) => e.node) ?? []
  const price = toDisplayPrice(raw)
  return {
    id: raw.id,
    handle: raw.handle,
    title: raw.title,
    description: raw.description,
    availableForSale: raw.availableForSale,
    vendor: raw.vendor,
    tags: raw.tags ?? [],
    productType: raw.productType ?? '',
    featuredImage: raw.featuredImage,
    images: listed.length > 0 ? listed : raw.featuredImage ? [raw.featuredImage] : [],
    price,
    quickAdd: quickAddFor(
      raw.availableForSale,
      (raw.variants?.edges ?? []).map((e) => e.node),
      isProductPriceOnRequest(price),
    ),
  }
}

export function toProduct(raw: ShopifyProduct): Product {
  const collection = raw.collections?.edges.map((e) => e.node).find((c) => !isHiddenCollection(c))
  return {
    ...toProductSummary(raw),
    descriptionHtml: raw.descriptionHtml ?? '',
    options: raw.options.map(({ name, values, optionValues }) => ({ name, values, swatches: toSwatches(optionValues) })),
    variants: raw.variants.edges.map((e) => toVariant(e.node as ShopifyProductVariant)),
    primaryCollection: collection ? { handle: collection.handle, title: collection.title } : null,
    specs: toProductSpecs(raw.details),
  }
}

function toSwatches(values: ShopifyOptionValue[] | undefined): Record<string, OptionSwatch> {
  const swatches: Record<string, OptionSwatch> = {}
  for (const value of values ?? []) {
    const color = value.swatch?.color ?? null
    const imageUrl = value.swatch?.image?.previewImage?.url ?? null
    if (color || imageUrl) swatches[value.name] = { color, imageUrl }
  }
  return swatches
}

/**
 * Every photo a Product page shows: the Product's own, then any photo only a Variant has, once each.
 * The list is the same whichever Variant is chosen, so a gallery can move to the chosen Variant's photo.
 */
export function productPhotos(product: Product): ShopifyImage[] {
  const seen = new Set(product.images.map((i) => i.url))
  const extra: ShopifyImage[] = []
  for (const v of product.variants) {
    if (v.image && !seen.has(v.image.url)) {
      seen.add(v.image.url)
      extra.push(v.image)
    }
  }
  return [...product.images, ...extra]
}

export function toVariant(raw: ShopifyProductVariant): Variant {
  return {
    id: raw.id,
    title: raw.title,
    availableForSale: raw.availableForSale,
    price: raw.price,
    compareAtPrice: isPriceOnRequest(raw.price) ? null : above(raw.compareAtPrice, raw.price),
    selectedOptions: raw.selectedOptions,
    image: raw.image,
  }
}

export function toCollectionSummary(raw: Pick<ShopifyCollection, 'id' | 'handle' | 'title' | 'description' | 'image'>): CollectionSummary {
  return { id: raw.id, handle: raw.handle, title: raw.title, description: raw.description, image: raw.image }
}
