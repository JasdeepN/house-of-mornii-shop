import { useMemo, useState } from 'react'
import { Link, useParams, useLocation } from 'react-router-dom'
import { Minus, Plus, ArrowsOut } from '@phosphor-icons/react'
import {
  useProduct,
  useRelatedProducts,
  useProductListing,
  formatMoney,
  formatDisplayPrice,
  defaultVariant,
  variantWithOption,
  productPhotos,
  type Product,
  type Variant,
  type ShopifyImage,
} from '@/lib/shopify'
import { useCart } from '@/context/CartContext'
import { trackAddToCart } from '@/lib/analytics'
import { sanitizeRichText } from '@/lib/sanitize-html'
import { getEnquiryConfig } from '@/lib/siteConfig'
import { useSEO } from '@/hooks/useSEO'
import { ProductGallery } from '@/components/ProductGallery'
import { SwatchDot } from '@/components/SwatchDot'
import { EnquiryForm } from '@/components/EnquiryForm'
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from '@/components/ui/accordion'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import type { ProductLayout } from './versions'
import { Eyebrow, OutfitColourSwatches, SampleTag } from './sections'

function OptionPicker({
  product,
  variant,
  onChange,
  swatches,
}: {
  product: Product
  variant: Variant | null
  onChange: (v: Variant) => void
  swatches: boolean
}) {
  if (product.variants.length <= 1) return null
  return (
    <div className="flex flex-col gap-5">
      {product.options.map((option) => {
        const chosen = variant?.selectedOptions.find((o) => o.name === option.name)?.value
        // Round swatches only when Shopify has one for every value; otherwise named buttons, each with its swatch if set.
        const asSwatches = swatches && option.values.every((v) => option.swatches?.[v])
        return (
          <fieldset key={option.name} className="m-0 border-0 p-0">
            <legend className="mb-2 text-sm">
              {option.name}
              {chosen && (
                <>
                  : <strong>{chosen}</strong>
                </>
              )}
            </legend>
            <div className="flex flex-wrap gap-2">
              {option.values.map((value) => {
                const candidate = variantWithOption(product, variant, option.name, value)
                const selected = chosen === value
                const available = candidate?.availableForSale ?? false
                return asSwatches ? (
                  <button
                    key={value}
                    type="button"
                    aria-label={available ? value : `${value}, sold out`}
                    aria-pressed={selected}
                    onClick={() => candidate && onChange(candidate)}
                    className={cn(
                      'grid size-11 place-items-center rounded-full border',
                      selected ? 'border-primary' : 'border-transparent',
                      !available && 'opacity-40',
                    )}
                  >
                    <SwatchDot swatch={option.swatches![value]} className="size-[30px]" />
                  </button>
                ) : (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => candidate && onChange(candidate)}
                    className={cn(
                      'inline-flex min-h-11 items-center gap-2 rounded-full border px-[18px] text-sm',
                      selected ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-foreground hover:border-primary',
                      !available && 'line-through opacity-50',
                    )}
                  >
                    {option.swatches?.[value] && <SwatchDot swatch={option.swatches[value]} />}
                    {value}
                  </button>
                )
              })}
            </div>
          </fieldset>
        )
      })}
    </div>
  )
}

function AddToBag({ product, variant }: { product: Product; variant: Variant | null }) {
  const { addToCart, openCart } = useCart()
  const [quantity, setQuantity] = useState(1)
  const [adding, setAdding] = useState(false)
  const available = variant?.availableForSale ?? false

  const add = async () => {
    if (!variant || !available) return
    setAdding(true)
    try {
      const added = await addToCart(variant.id, quantity)
      if (!added) return
      trackAddToCart({
        id: variant.id,
        name: product.title,
        price: variant.price.amount,
        quantity,
        currency: variant.price.currencyCode,
      })
      openCart()
    } finally {
      setAdding(false)
    }
  }

  return (
    <div className="flex gap-3">
      <div className="flex items-center rounded-md border border-border bg-card">
        <button
          type="button"
          aria-label="Decrease quantity"
          disabled={quantity <= 1}
          onClick={() => setQuantity((q) => Math.max(1, q - 1))}
          className="grid h-12 w-11 place-items-center disabled:opacity-40"
        >
          <Minus size={16} aria-hidden="true" />
        </button>
        <span aria-live="polite" aria-label={`Quantity ${quantity}`} className="min-w-7 text-center">
          {quantity}
        </span>
        <button
          type="button"
          aria-label="Increase quantity"
          onClick={() => setQuantity((q) => Math.min(10, q + 1))}
          className="grid h-12 w-11 place-items-center"
        >
          <Plus size={16} aria-hidden="true" />
        </button>
      </div>
      <button
        type="button"
        disabled={!available || adding}
        onClick={add}
        className="min-h-12 flex-1 rounded-md bg-primary text-base text-primary-foreground hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-border disabled:text-muted-foreground"
      >
        {!available ? 'Sold out' : adding ? 'Adding…' : 'Add to bag'}
      </button>
    </div>
  )
}

function Price({ product, variant, className }: { product: Product; variant: Variant | null; className?: string }) {
  return (
    <p className={cn('text-[22px] font-bold', className)}>
      {variant ? formatMoney(variant.price) : formatDisplayPrice(product.price)}
      {variant?.compareAtPrice && (
        <s className="ml-2 text-base font-normal text-muted-foreground">{formatMoney(variant.compareAtPrice)}</s>
      )}
    </p>
  )
}

function Details({ product }: { product: Product }) {
  // Set includes, Measurements, Styling and Care (#31) need Product metafields that the store doesn't have yet,
  // so their words are the stakeholder's sample text from the Bagh Choker Set and carry a Sample tag.
  return (
    <Accordion type="single" collapsible defaultValue="included">
      <AccordionItem value="included">
        <AccordionTrigger className="min-h-11 text-base">What&rsquo;s included</AccordionTrigger>
        <AccordionContent>
          <SampleTag />
          <ul className="mt-3 list-disc space-y-1 pl-5">
            <li>Wide choker with teardrop drops and pearl fringe</li>
            <li>Matching earrings with pearl drops</li>
          </ul>
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="details">
        <AccordionTrigger className="min-h-11 text-base">Details and measurements</AccordionTrigger>
        <AccordionContent>
          {product.descriptionHtml && (
            <div
              className="prose prose-sm max-w-none [overflow-wrap:anywhere]"
              dangerouslySetInnerHTML={{ __html: sanitizeRichText(product.descriptionHtml) }}
            />
          )}
          <p className="mt-3">
            <SampleTag className="mr-2" />
            Earrings about 5.6 cm long. Central drop about 5 cm. Choker about 12 cm across when curved.
          </p>
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="styling">
        <AccordionTrigger className="min-h-11 text-base">Styling</AccordionTrigger>
        <AccordionContent>
          <p>
            <SampleTag className="mr-2" />
            Pair with a scoop, sweetheart or open neckline so the piece sits cleanly at the throat. Deep green, maroon, cream and
            antique-gold outfits let it read clearly in photographs.
          </p>
          <OutfitColourSwatches className="mt-4" />
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="shipping">
        <AccordionTrigger className="min-h-11 text-base">Shipping, returns and care</AccordionTrigger>
        <AccordionContent>
          <p>
            Read our <Link to="/policies/shipping" className="text-primary underline">shipping policy</Link> and{' '}
            <Link to="/policies/refund" className="text-primary underline">refund policy</Link>.
          </p>
          <p className="mt-2">
            <SampleTag className="mr-2" />
            Store flat in its box, away from water and perfume.
          </p>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  )
}

const MOMENT_TAGS = ['Reception', 'Sangeet', 'Deep green outfits', 'Maroon', 'Cream and gold']

/** The collection line above the title, and the occasion and outfit tags below the price. Both are sample words. */
function CollectionLine({ centered = false }: { centered?: boolean }) {
  return (
    <Eyebrow className={cn('flex flex-wrap items-center gap-x-2 gap-y-1', centered && 'justify-center')}>
      <span>Rang collection · Reception and sangeet</span>
      <SampleTag />
    </Eyebrow>
  )
}

function MomentTags({ centered = false }: { centered?: boolean }) {
  return (
    <ul aria-label="Made for" className={cn('flex flex-wrap gap-2', centered && 'justify-center')}>
      {MOMENT_TAGS.map((tag) => (
        <li key={tag} className="rounded-full border border-border bg-card px-3.5 py-1 text-sm">
          {tag}
        </li>
      ))}
    </ul>
  )
}

/** Real availability, plus the stakeholder's "Only 2 available" as a sample: the store doesn't share stock counts yet. */
function StockLine({ available, centered = false }: { available: boolean; centered?: boolean }) {
  return (
    <p className={cn('flex flex-wrap items-center gap-2 text-sm', centered && 'justify-center')}>
      <span aria-hidden="true" className={cn('size-2 rounded-full', available ? 'bg-primary' : 'bg-border')} />
      {available ? (
        <>
          Only 2 available <SampleTag />
        </>
      ) : (
        'Sold out'
      )}
    </p>
  )
}

function SuitMyOutfit() {
  return (
    <Link
      to="/contact#styling"
      className="flex min-h-12 w-full items-center justify-center rounded-md border border-primary text-[15px] text-primary no-underline hover:bg-primary hover:text-primary-foreground"
    >
      Will this suit my outfit?
    </Link>
  )
}

function InfoRow() {
  const cell = 'flex flex-col gap-1 px-4 py-3 text-sm'
  return (
    <div className="grid grid-cols-1 border border-border bg-card sm:grid-cols-3 sm:divide-x sm:divide-border">
      <div className={cell}>
        <span className="font-bold">Dispatch</span>
        <span>
          Ships within 1 business day <SampleTag className="ml-1" />
        </span>
      </div>
      <div className={cn(cell, 'border-t border-border sm:border-t-0')}>
        <span className="font-bold">Delivery and returns</span>
        <span className="flex flex-wrap gap-x-3">
          <Link to="/policies/shipping" className="inline-flex min-h-11 items-center text-primary underline">Delivery</Link>
          <Link to="/policies/refund" className="inline-flex min-h-11 items-center text-primary underline">Returns</Link>
        </span>
      </div>
      <div className={cn(cell, 'border-t border-border sm:border-t-0')}>
        <span className="font-bold">Styling help</span>
        <Link to="/contact#styling" className="inline-flex min-h-11 items-center text-primary underline">
          Send your outfit for guidance
        </Link>
      </div>
    </div>
  )
}

/**
 * One considered pairing instead of a row of related pieces. The store has no field for a chosen pairing yet,
 * so it is the first other piece from the same collection, or else from the whole catalog.
 */
function Pairing({ product, linkBase }: { product: Product; linkBase: string }) {
  const related = useRelatedProducts(product, 1)
  const catalog = useProductListing({ pageSize: 8 })
  const { addToCart, openCart } = useCart()
  const pair = related.products[0] ?? catalog.products.find((p) => p.id !== product.id)
  if (!pair) return null
  const add = async () => {
    if (pair.quickAdd.kind !== 'add') return
    if (await addToCart(pair.quickAdd.variantId, 1)) openCart()
  }
  return (
    <section aria-labelledby="mockup-pairing" className="mt-20 border-t border-border pt-14">
      <div className="grid items-center gap-8 md:grid-cols-[1fr_1.2fr] md:gap-14">
        <div>
          <Eyebrow>Complete the look</Eyebrow>
          <h2 id="mockup-pairing" className="mt-3 font-heading text-3xl lg:text-4xl">
            Finish it quietly.
          </h2>
          <p className="mt-3 leading-relaxed text-muted-foreground">One considered pairing, not a wall of unrelated products.</p>
        </div>
        <div className="grid grid-cols-[120px_1fr] items-center gap-5 border border-border bg-card p-4 sm:grid-cols-[160px_1fr]">
          <div className="relative aspect-square overflow-hidden bg-muted">
            {pair.featuredImage && (
              <img src={pair.featuredImage.url} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-contain p-[8%]" />
            )}
          </div>
          <div className="min-w-0">
            {pair.productType && <p className="text-sm text-muted-foreground">{pair.productType}</p>}
            <h3 className="mt-1 font-heading text-xl [overflow-wrap:anywhere]">{pair.title}</h3>
            <p className="mt-1 font-bold">{formatDisplayPrice(pair.price)}</p>
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
              {pair.quickAdd.kind === 'add' && (
                <button
                  type="button"
                  onClick={add}
                  className="min-h-11 rounded-md bg-primary px-5 text-sm text-primary-foreground hover:bg-primary-hover"
                >
                  Add to bag
                </button>
              )}
              <Link to={`${linkBase}/products/${pair.handle}`} className="inline-flex min-h-11 items-center text-sm text-primary underline">
                View the piece
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function Ask({ product, variant, asButton }: { product: Product; variant: Variant | null; asButton: boolean }) {
  const [open, setOpen] = useState(false)
  const location = useLocation()
  if (!getEnquiryConfig().enabled) return null
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          asButton
            ? 'flex min-h-12 w-full items-center justify-center rounded-md border border-primary text-[15px] text-primary hover:bg-primary hover:text-primary-foreground'
            : 'min-h-11 text-sm text-primary underline underline-offset-4',
        )}
      >
        Ask about this piece
      </button>
      {open && (
        <EnquiryForm
          kind="product"
          className="mt-4"
          product={{
            title: product.title,
            url: location.pathname,
            ...(variant?.title && variant.title !== 'Default Title' ? { variant: variant.title } : {}),
          }}
        />
      )}
    </div>
  )
}

function JewelBoxGallery({ images, title }: { images: ShopifyImage[]; title: string }) {
  const [enlarged, setEnlarged] = useState<ShopifyImage | null>(null)
  const [first, ...rest] = images
  if (!first) return <div className="aspect-square bg-muted" />
  const tile = (image: ShopifyImage, i: number, wide: boolean) => (
    <div key={image.url} className={cn('relative aspect-square overflow-hidden rounded-2xl bg-muted', wide && 'col-span-2')}>
      <img src={image.url} alt={i === 0 ? title : ''} className="h-full w-full object-contain p-[6%]" loading={i === 0 ? 'eager' : 'lazy'} />
      <button
        type="button"
        onClick={() => setEnlarged(image)}
        aria-label={`Enlarge photo ${i + 1}`}
        className="absolute right-3 bottom-3 inline-flex min-h-11 items-center gap-2 rounded-full bg-card px-4 text-sm shadow-sm"
      >
        <ArrowsOut size={16} aria-hidden="true" />
        {wide && 'Enlarge'}
      </button>
    </div>
  )
  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        {tile(first, 0, true)}
        {rest.slice(0, 2).map((image, i) => tile(image, i + 1, false))}
      </div>
      <Dialog open={enlarged !== null} onOpenChange={(o) => !o && setEnlarged(null)}>
        <DialogContent className="max-w-[min(92vw,900px)] bg-card">
          <DialogTitle className="sr-only">{title}</DialogTitle>
          {enlarged && <img src={enlarged.url} alt={title} className="max-h-[80vh] w-full object-contain" />}
        </DialogContent>
      </Dialog>
    </>
  )
}

function Ornament() {
  return (
    <svg width="96" height="10" viewBox="0 0 96 10" aria-hidden="true" className="mx-auto mb-4 block text-gold">
      <path d="M0 5h38M58 5h38" stroke="currentColor" />
      <path d="M48 1l4 4-4 4-4-4z" fill="none" stroke="currentColor" />
    </svg>
  )
}

export function MockupProduct({ layout, linkBase }: { layout: ProductLayout; linkBase: string }) {
  const { handle = '' } = useParams()
  const { data: product, isLoading, error } = useProduct(handle)
  const [chosen, setChosen] = useState<Variant | null>(null)
  const variant = useMemo(() => chosen ?? (product ? defaultVariant(product) : null), [chosen, product])
  useSEO({ title: product?.title, noindex: true })

  if (isLoading) return <div className="min-h-[60vh]" aria-busy="true" />
  if (error || !product) {
    return (
      <div className="mx-auto max-w-lg px-6 py-24 text-center">
        <h1 className="font-heading text-3xl">This piece could not be found</h1>
        <Link to={linkBase || '/'} className="mt-6 inline-flex min-h-11 items-center text-primary underline">
          Back to the home page
        </Link>
      </div>
    )
  }

  const photos = productPhotos(product)
  // The jewel box puts the chosen Variant's photo in its large first tile.
  const chosenPhoto = variant?.image ? photos.find((p) => p.url === variant.image?.url) : undefined
  const boxPhotos = chosenPhoto ? [chosenPhoto, ...photos.filter((p) => p !== chosenPhoto)] : photos
  const available = variant?.availableForSale ?? product.availableForSale
  const crumbs = (
    <nav aria-label="Breadcrumb" className="mb-6 text-sm text-muted-foreground">
      <Link to={linkBase || '/'} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">Home</Link>
      {' / '}
      <Link to="/shop" className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">Shop</Link>
      {' / '}
      <span aria-current="page" className="[overflow-wrap:anywhere]">{product.title}</span>
    </nav>
  )

  if (layout === 'gallery') {
    return (
      <div className="mx-auto max-w-[1280px] px-6 pt-6 pb-24 md:px-16">
        {crumbs}
        <div className="grid items-start gap-10 lg:grid-cols-[7fr_5fr] lg:gap-16">
          <div className="min-w-0">
            <ProductGallery images={photos} title={product.title} activeImageUrl={variant?.image?.url} />
          </div>
          <div className="flex min-w-0 flex-col gap-5 lg:sticky lg:top-28">
            <div>
              <CollectionLine />
              <h1 className="mt-3 font-heading text-[clamp(2rem,3.5vw,2.625rem)] leading-[1.1] [overflow-wrap:anywhere]">{product.title}</h1>
              {product.productType && <p className="mt-1 text-muted-foreground">{product.productType}</p>}
              <Price product={product} variant={variant} className="mt-3" />
              <div className="mt-2">
                <StockLine available={available} />
              </div>
            </div>
            {product.description && <p className="line-clamp-3 leading-relaxed">{product.description}</p>}
            <MomentTags />
            <OptionPicker product={product} variant={variant} onChange={setChosen} swatches />
            <AddToBag product={product} variant={variant} />
            <SuitMyOutfit />
            <Ask product={product} variant={variant} asButton={false} />
            <InfoRow />
            <Details product={product} />
          </div>
        </div>
        <Pairing product={product} linkBase={linkBase} />
      </div>
    )
  }
  return (
    <div className="mx-auto max-w-[1280px] px-6 pt-6 pb-24 md:px-16">
      {crumbs}
      <div className="grid items-start gap-10 lg:grid-cols-[1fr_460px] lg:gap-14">
        <div className="min-w-0">
          <JewelBoxGallery images={boxPhotos} title={product.title} />
          <div className="mt-8">
            <InfoRow />
          </div>
        </div>
        <div className="m-1.5 min-w-0 border border-gold bg-card px-6 pt-10 pb-7 outline outline-1 outline-offset-[5px] outline-gold md:px-9 lg:sticky lg:top-28">
          <Ornament />
          <CollectionLine centered />
          <h1 className="mt-3 text-center font-heading text-[clamp(1.875rem,3vw,2.25rem)] leading-[1.12] [overflow-wrap:anywhere]">{product.title}</h1>
          {product.productType && <p className="mt-2 text-center text-sm text-muted-foreground">{product.productType}</p>}
          <Price product={product} variant={variant} className="mt-4 text-center" />
          <div className="mt-2">
            <StockLine available={available} centered />
          </div>
          {product.description && <p className="mt-5 line-clamp-4 text-[15px] leading-relaxed">{product.description}</p>}
          <div className="mt-5">
            <MomentTags centered />
          </div>
          <div className="mt-6">
            <OptionPicker product={product} variant={variant} onChange={setChosen} swatches={false} />
          </div>
          <div className="mt-6">
            <AddToBag product={product} variant={variant} />
          </div>
          <div className="mt-3">
            <SuitMyOutfit />
          </div>
          <div className="mt-3">
            <Ask product={product} variant={variant} asButton />
          </div>
          <div className="mt-4">
            <Details product={product} />
          </div>
        </div>
      </div>
      <Pairing product={product} linkBase={linkBase} />
    </div>
  )
}
