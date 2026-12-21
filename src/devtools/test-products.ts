// Test-only builders for the dev store banner's tests.
import type { CollectionSummary, Product, ProductSummary, ShopifyImage } from '@/lib/shopify'

export const photo = (altText: string | null = 'Gold choker on a stand'): ShopifyImage => ({
  url: `https://cdn.example.com/${Math.random().toString(36).slice(2)}.jpg`,
  altText,
  width: 1000,
  height: 1000,
})

const cad = (amount: string) => ({ amount, currencyCode: 'CAD' })

export function summary(over: Partial<ProductSummary> = {}): ProductSummary {
  const images = over.images ?? [photo(), photo()]
  return {
    id: 'gid://shopify/Product/1',
    handle: 'bagh-choker-set',
    title: 'Bagh Choker Set',
    description: 'A kundan choker with green glass beads.',
    availableForSale: true,
    vendor: 'House of Mornii',
    tags: [],
    productType: 'Necklace',
    featuredImage: images[0] ?? null,
    images,
    price: { min: cad('120.00'), max: cad('120.00'), isRange: false, compareAt: null, percentOff: 0 },
    quickAdd: { kind: 'add', variantId: 'gid://shopify/ProductVariant/1' },
    ...over,
  }
}

export function product(over: Partial<Product> = {}): Product {
  const base = summary(over)
  return {
    ...base,
    descriptionHtml: `<p>${base.description}</p>`,
    options: [],
    variants: [
      {
        id: 'gid://shopify/ProductVariant/1',
        title: 'Default Title',
        availableForSale: true,
        price: base.price.min,
        compareAtPrice: null,
        selectedOptions: [],
        image: null,
      },
    ],
    primaryCollection: { handle: 'bridal', title: 'Bridal' },
    specs: [
      { key: 'base_metal', label: 'Base metal', value: 'Brass' },
      { key: 'plating', label: 'Plating', value: '22k gold plated' },
      { key: 'stones', label: 'Stones', value: 'Kundan' },
      { key: 'weight', label: 'Weight', value: '80 g' },
      { key: 'clasp_type', label: 'Clasp type', value: 'Cord tie' },
    ],
    ...over,
  }
}

export function collection(over: Partial<CollectionSummary> = {}): CollectionSummary {
  return {
    id: 'gid://shopify/Collection/1',
    handle: 'bridal',
    title: 'Bridal',
    description: 'Pieces for the wedding week.',
    image: photo(),
    ...over,
  }
}
