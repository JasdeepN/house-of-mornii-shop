import { useMemo, useCallback, useEffect } from 'react'
import { useParams, useSearchParams, Link } from 'react-router-dom'
import { PageShell } from '@/components/layout/PageShell'
import { ProductGridSkeleton } from '@/components/LoadingSkeletons'
import { primaryButtonClass, secondaryButtonClass } from '@/components/layout/styles'
import { ProductListingLayout } from '@/components/ProductListingLayout'
import {
  useProductListing,
  parseListingFilters,
  withListingFilters,
  viewListing,
  type ListingFilters,
} from '@/lib/shopify'
import { useErrorHandler } from '@/lib/errorHandler'
import { useSEO } from '@/hooks/useSEO'
import { trackViewItemList } from '@/lib/analytics'

export function CollectionPage() {
  const { handle } = useParams<{ handle: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const filters = useMemo(() => parseListingFilters(searchParams), [searchParams])

  const listing = useProductListing({ collection: handle, sort: filters.sort, all: true })
  const { collection, products } = listing
  const errorDisplay = useErrorHandler(listing.error)

  useSEO({
    title: collection?.title,
    description: collection?.description || `Shop the ${collection?.title || ''} collection from House of Mornii.`,
    image: collection?.image?.url,
  })

  // No `replace`: Back and Forward restore the filters.
  const handleFiltersChange = useCallback(
    (next: ListingFilters) => setSearchParams(withListingFilters(searchParams, next)),
    [searchParams, setSearchParams],
  )

  const shown = useMemo(
    () => viewListing(products, { type: filters.type, hideSoldOut: filters.hideSoldOut }).products,
    [products, filters.type, filters.hideSoldOut],
  )

  const trackedProducts = useMemo(
    () => shown.slice(0, 12).map((p) => ({ id: p.id, name: p.title, price: p.price.min.amount })),
    [shown],
  )

  // Keep this before any conditional return so hook order stays stable.
  useEffect(() => {
    if (collection && trackedProducts.length > 0) {
      trackViewItemList(collection.title, trackedProducts)
    }
  }, [collection, trackedProducts])

  if (listing.isLoading) {
    return (
      <PageShell title="Collection" hideTitle breadcrumb={[{ label: 'Collections', to: '/collections' }]}>
        <ProductGridSkeleton label="Loading the collection" />
      </PageShell>
    )
  }

  if (errorDisplay) {
    return (
      <PageShell title={errorDisplay.title} lead={errorDisplay.message} width="narrow">
        {errorDisplay.showRetry && (
          <button type="button" onClick={() => window.location.reload()} className={secondaryButtonClass}>
            Try again
          </button>
        )}
      </PageShell>
    )
  }

  if (listing.notFound || !collection) {
    return (
      <PageShell title="Collection not found" lead="This collection doesn't exist or couldn't be loaded." width="narrow">
        <Link to="/collections" className={primaryButtonClass}>
          Browse the collections
        </Link>
      </PageShell>
    )
  }

  return (
    <ProductListingLayout
      title={collection.title}
      breadcrumb={[{ label: 'Collections', to: '/collections' }, { label: collection.title }]}
      intro={collection.description || undefined}
      products={products}
      isLoading={false}
      filters={filters}
      onFiltersChange={handleFiltersChange}
    />
  )
}
