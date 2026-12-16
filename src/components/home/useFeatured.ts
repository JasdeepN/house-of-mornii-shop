import { useMemo, useState } from 'react'
import { useProductListing, viewListing } from '@/lib/shopify'

/** Up to six pieces, with a tab for each of the three most common Product types. */
export function useFeatured() {
  const listing = useProductListing({ pageSize: 24 })
  const [type, setType] = useState<string | null>(null)
  const types = useMemo(
    () =>
      viewListing(listing.products, { type: null, hideSoldOut: false })
        .types.slice()
        .sort((a, b) => b.count - a.count)
        .slice(0, 3)
        .map((t) => t.type),
    [listing.products],
  )
  const shown = (type ? listing.products.filter((p) => p.productType === type) : listing.products).slice(0, 6)
  return { listing, types, type, setType, shown }
}
