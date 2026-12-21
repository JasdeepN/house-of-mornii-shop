// Shopify Storefront API types
// Matches the GraphQL Storefront API 2026-01 schema

export interface ShopifyMoney {
  amount: string
  currencyCode: string
}

export interface ShopifyImage {
  url: string
  altText: string | null
  width: number
  height: number
}

export interface ShopifyProductVariant {
  id: string
  title: string
  availableForSale: boolean
  price: ShopifyMoney
  compareAtPrice: ShopifyMoney | null
  selectedOptions: { name: string; value: string }[]
  image: ShopifyImage | null
}

/** One value of a Product option, with the swatch the merchant set on it in Shopify (or null). */
export interface ShopifyOptionValue {
  name: string
  swatch: { color: string | null; image: { previewImage: { url: string } | null } | null } | null
}

/** What a listing card's Variant edges carry: just enough for quick-add. */
export type ShopifyCardVariant = Pick<ShopifyProductVariant, 'id' | 'availableForSale'>

export interface ShopifyProduct {
  id: string
  handle: string
  title: string
  description: string
  descriptionHtml: string
  availableForSale: boolean
  featuredImage: ShopifyImage | null
  images: { edges: { node: ShopifyImage }[] }
  /** `optionValues` comes only from the Product page query; it carries each value's swatch. */
  options: { id: string; name: string; values: string[]; optionValues?: ShopifyOptionValue[] }[]
  /** Full Variants from a Product page query; card queries carry only `id` and `availableForSale`. */
  variants: { edges: { node: ShopifyProductVariant | ShopifyCardVariant }[] }
  priceRange: {
    minVariantPrice: ShopifyMoney
    maxVariantPrice: ShopifyMoney
  }
  tags?: string[]
  vendor: string
  collections?: { edges: { node: { handle: string; title: string } }[] }
  productType?: string
  compareAtPriceRange?: { minVariantPrice: ShopifyMoney }
  /** Product detail metafields (./product-fields); only the Product page query asks for them. */
  details?: ({ key: string; value: string; type: string } | null)[] | null
}

export interface ShopifyCollection {
  id: string
  handle: string
  title: string
  description: string
  image: ShopifyImage | null
  products: {
    edges: { node: ShopifyProduct; cursor: string }[]
    pageInfo: { hasNextPage: boolean; endCursor: string | null }
  }
}

export interface ShopifyCartLine {
  id: string
  quantity: number
  merchandise: {
    id: string
    title: string
    product: {
      handle: string
      title: string
      featuredImage: ShopifyImage | null
    }
    price: ShopifyMoney
    selectedOptions: { name: string; value: string }[]
    image: ShopifyImage | null
  }
  cost: {
    totalAmount: ShopifyMoney
    amountPerQuantity: ShopifyMoney
  }
}

export interface ShopifyCart {
  id: string
  checkoutUrl: string
  totalQuantity: number
  lines: {
    edges: { node: ShopifyCartLine }[]
  }
  cost: {
    subtotalAmount: ShopifyMoney
    totalAmount: ShopifyMoney
    totalTaxAmount: ShopifyMoney | null
  }
}

// Helper to flatten edges/node structure
export function flattenEdges<T>(connection: { edges: { node: T }[] }): T[] {
  return connection.edges.map((edge) => edge.node)
}

// Format Shopify money to CAD display string
export function formatMoney(money: ShopifyMoney): string {
  return new Intl.NumberFormat('en-CA', {
    style: 'currency',
    currency: money.currencyCode,
  }).format(parseFloat(money.amount))
}

