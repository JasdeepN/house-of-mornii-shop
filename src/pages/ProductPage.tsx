import { useState, useMemo, useRef, useEffect } from 'react'
import { useParams, useLocation, Link } from 'react-router-dom'
import { useProduct, defaultVariant, productPhotos } from '@/lib/shopify'
import type { Product, Variant } from '@/lib/shopify'
import { useErrorHandler } from '@/lib/errorHandler'
import { ProductGallery } from '@/components/ProductGallery'
import { DevGhost } from '@/components/DevGhost'
import { useDescription } from '@/components/product/use-description'
import { ProductPageSkeleton } from '@/components/LoadingSkeletons'
import { useSEO } from '@/hooks/useSEO'
import { trackViewItem } from '@/lib/analytics'
import { JsonLd, productSchema } from '@/components/JsonLd'
import { PageBreadcrumb } from '@/components/PageBreadcrumb'
import { Container, PageShell } from '@/components/layout/PageShell'
import { pageTitleClass, primaryButtonClass, secondaryButtonClass } from '@/components/layout/styles'
import {
  AddToBag,
  Ask,
  CollectionLine,
  Details,
  InfoRow,
  MomentTags,
  OptionPicker,
  Pairing,
  Price,
  StickyAddBar,
  StockLine,
  SuitMyOutfit,
} from '@/components/product/ProductDetails'

/** The Collection's title for the breadcrumb: the Product's own when it is that Collection, else the handle read as words. */
function cameFromTitle(handle: string, primary: { handle: string; title: string } | null): string {
  if (primary?.handle === handle) return primary.title
  const words = decodeURIComponent(handle).replace(/-/g, ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/**
 * A Product, in the v1 "Cream window" gallery layout: photos on the left, the buying panel on the right,
 * then one considered pairing. It lays out its own two columns, so only its messages use PageShell.
 */
export function ProductPage() {
  const { handle } = useParams()
  const location = useLocation()
  const { data: product, isLoading, error } = useProduct(handle ?? '')
  const errorDisplay = useErrorHandler(error)
  const [selectedVariant, setSelectedVariant] = useState<Variant | null>(null)
  const [showStickyATC, setShowStickyATC] = useState(false)
  const atcRef = useRef<HTMLDivElement>(null)

  // The phone's Add to bag bar shows while the main Add to bag is out of view.
  useEffect(() => {
    const el = atcRef.current
    if (!el) return
    const observer = new IntersectionObserver(([entry]) => setShowStickyATC(!entry.isIntersecting), { threshold: 0 })
    observer.observe(el)
    return () => observer.disconnect()
  }, [product])

  const activeVariant = useMemo(() => {
    if (selectedVariant) return selectedVariant
    return product ? defaultVariant(product) : null
  }, [product, selectedVariant])

  const primaryCollection = product?.primaryCollection ?? null

  // A card passes the list it came from so the breadcrumb returns there with its filters.
  const from = (location.state as { from?: unknown } | null)?.from
  const cameFrom = typeof from === 'string' && (from.startsWith('/shop') || from.startsWith('/collections/')) ? from : null
  const cameFromCollectionHandle = cameFrom?.startsWith('/collections/') ? cameFrom.slice('/collections/'.length).split(/[?#/]/)[0] : null

  useSEO({
    title: product?.title,
    description: product?.description,
    image: product?.featuredImage?.url,
    type: 'product',
  })

  useEffect(() => {
    if (product) {
      trackViewItem({
        id: product.id,
        name: product.title,
        price: product.price.min.amount,
        currency: product.price.min.currencyCode,
      })
    }
  }, [product?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (isLoading) {
    return <ProductPageSkeleton />
  }

  if (errorDisplay) {
    return (
      <PageShell title={errorDisplay.title} lead={errorDisplay.message} width="narrow">
        {errorDisplay.showRetry ? (
          <button
            type="button"
            onClick={() => window.location.reload()}
            className={secondaryButtonClass}
          >
            Try again
          </button>
        ) : (
          <Link
            to="/collections"
            className={primaryButtonClass}
          >
            Browse the collections
          </Link>
        )}
      </PageShell>
    )
  }

  if (!product) {
    return (
      <PageShell title="This piece could not be found" lead="It may no longer be available." width="narrow">
        <Link
          to="/collections"
          className={primaryButtonClass}
        >
          Browse the collections
        </Link>
      </PageShell>
    )
  }

  const listCrumbs: { label: string; to: string }[] = cameFrom
    ? [{ label: cameFromCollectionHandle ? cameFromTitle(cameFromCollectionHandle, primaryCollection) : 'Shop', to: cameFrom }]
    : [
        { label: 'Collections', to: '/collections' },
        ...(primaryCollection ? [{ label: primaryCollection.title, to: `/collections/${primaryCollection.handle}` }] : []),
      ]
  const available = activeVariant?.availableForSale ?? product.availableForSale

  return (
    <div className="pt-6 pb-24 md:pt-8">
      <JsonLd data={productSchema(product)} />
      <Container>
        <PageBreadcrumb items={[{ label: 'Home', to: '/' }, ...listCrumbs, { label: product.title, to: `/products/${product.handle}` }]} className="mb-4" />
        <div className="grid items-start gap-10 lg:grid-cols-[7fr_5fr] lg:gap-16">
          <div className="min-w-0">
            <ProductGallery images={productPhotos(product)} title={product.title} activeImageUrl={activeVariant?.image?.url} />
          </div>
          <div className="flex min-w-0 flex-col gap-5 lg:sticky lg:top-[calc(7rem+var(--dev-banner-h,0px))]">
            <div>
              <CollectionLine collection={primaryCollection} />
              <h1 className={`mt-3 ${pageTitleClass}`}>{product.title}</h1>
              {product.productType && <p className="mt-1 text-muted-foreground">{product.productType}</p>}
              {!product.productType && <DevGhost kind="block" label="No product type" hint="Set the Type in Shopify." />}
              <Price product={product} variant={activeVariant} className="mt-3" />
              <div className="mt-2">
                <StockLine available={available} />
              </div>
            </div>
            <Intro product={product} />
            <MomentTags />
            <OptionPicker product={product} variant={activeVariant} onChange={setSelectedVariant} swatches />
            {!hasColours(product) && (
              <DevGhost kind="block" label="No other colours" hint="If this piece comes in other colours, add them as variants in Shopify." />
            )}
            <div ref={atcRef}>
              <AddToBag product={product} variant={activeVariant} />
            </div>
            <SuitMyOutfit />
            <Ask product={product} variant={activeVariant} />
            <InfoRow />
            <Details product={product} />
          </div>
        </div>
        <Pairing product={product} />
      </Container>
      <StickyAddBar product={product} variant={activeVariant} visible={showStickyATC} />
    </div>
  )
}

/** True when the Product offers more than one colour (an option named Colour or Color). */
function hasColours(product: Product): boolean {
  return product.options.some((o) => /colou?r/i.test(o.name) && o.values.length > 1)
}

/** The description's opening paragraphs; its headed parts show in the accordions below (Details). */
function Intro({ product }: { product: Product }) {
  const { introHtml, introText } = useDescription(product)
  if (!product.descriptionHtml?.trim()) {
    return <DevGhost kind="block" label="No description" hint="Write one on the product in Shopify." />
  }
  if (!introText) return null
  return <div className="leading-relaxed [overflow-wrap:anywhere] [&_p+p]:mt-3 [&_ul]:list-disc [&_ul]:pl-5" dangerouslySetInnerHTML={{ __html: introHtml }} />
}
