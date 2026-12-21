import { useMemo } from 'react'
import type { Product } from '@/lib/shopify'
import { sanitizeRichText } from '@/lib/sanitize-html'
import { splitDescription, type DescriptionSections } from './description-sections'

/** What the description says under each heading, split once per description. */
export function useDescription(product: Product): DescriptionSections {
  return useMemo(() => splitDescription(sanitizeRichText(product.descriptionHtml || '')), [product.descriptionHtml])
}

