// Product detail fields: Product metafields the partner fills in on each Product in Shopify Admin
// (Products > a Product > Metafields). scripts/ensure-product-fields.ts creates them in the dev store,
// pinned and readable by the Storefront API; the product page shows the ones that have a value
// and leaves out empty ones (no placeholders, AGENTS.md).

export const PRODUCT_FIELD_NAMESPACE = 'custom'

export interface ProductFieldSpec {
  key: string
  /** The field's name in Shopify Admin and its label on the product page. */
  name: string
  /** Shopify metafield type. */
  type: 'single_line_text_field' | 'weight'
  /** Help text under the field in Shopify Admin. */
  description: string
}

export const PRODUCT_FIELDS: readonly ProductFieldSpec[] = [
  {
    key: 'base_metal',
    name: 'Base metal',
    type: 'single_line_text_field',
    description: 'What the piece is made of under any plating, for example brass or copper alloy.',
  },
  {
    key: 'plating',
    name: 'Plating',
    type: 'single_line_text_field',
    description: 'The finish on the metal, for example 22k gold plated or antique gold tone. Leave empty if none.',
  },
  {
    key: 'stones',
    name: 'Stones',
    type: 'single_line_text_field',
    description: 'Stones and beads, for example kundan, faux pearls and green glass beads.',
  },
  {
    key: 'weight',
    name: 'Weight',
    type: 'weight',
    description: 'The weight of the whole piece or set.',
  },
  {
    key: 'clasp_type',
    name: 'Clasp type',
    type: 'single_line_text_field',
    description: 'How it fastens, for example adjustable cord tie, lobster clasp or push-back earrings.',
  },
]

/** A filled-in detail as the product page shows it. */
export interface ProductSpec {
  key: string
  label: string
  value: string
}

/** The Storefront API selection for every field, aliased `details`; a field with no value comes back null. */
export const PRODUCT_FIELDS_SELECTION = `details: metafields(identifiers: [${PRODUCT_FIELDS.map(
  (f) => `{ namespace: "${PRODUCT_FIELD_NAMESPACE}", key: "${f.key}" }`,
).join(', ')}]) { key value type }`

export interface RawProductField {
  key: string
  value: string
  type: string
}

const WEIGHT_UNITS: Record<string, string> = { GRAMS: 'g', KILOGRAMS: 'kg', OUNCES: 'oz', POUNDS: 'lb' }

function formatValue(raw: RawProductField): string {
  const value = raw.value.trim()
  if (raw.type !== 'weight') return value
  try {
    const parsed = JSON.parse(value) as { value?: number; unit?: string }
    if (typeof parsed.value !== 'number') return ''
    const unit = WEIGHT_UNITS[parsed.unit ?? ''] ?? (parsed.unit ?? '').toLowerCase()
    return `${parsed.value} ${unit}`.trim()
  } catch {
    return ''
  }
}

/** The filled-in fields, in PRODUCT_FIELDS order. Unknown keys and empty values are left out. */
export function toProductSpecs(raw: (RawProductField | null)[] | null | undefined): ProductSpec[] {
  const byKey = new Map((raw ?? []).filter((r): r is RawProductField => !!r).map((r) => [r.key, r]))
  const specs: ProductSpec[] = []
  for (const field of PRODUCT_FIELDS) {
    const found = byKey.get(field.key)
    const value = found ? formatValue(found) : ''
    if (value) specs.push({ key: field.key, label: field.name, value })
  }
  return specs
}
