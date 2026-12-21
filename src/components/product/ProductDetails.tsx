/**
 * The product page pieces from the chosen v1 "Cream window" design (Dec 16).
 * Words the store has no data for yet (stock counts, set contents, measurements, styling notes)
 * carry a Sample tag, so it is clear what is real and what is for show.
 */
import { useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Minus, Plus } from '@phosphor-icons/react'
import {
  useRelatedProducts,
  useProductListing,
  formatDisplayPrice,
  formatVariantPrice,
  isPriceOnRequest,
  variantWithOption,
  PRODUCT_FIELDS,
  type Product,
  type Variant,
} from '@/lib/shopify'
import { useCart } from '@/context/CartContext'
import { trackAddToCart } from '@/lib/analytics'
import { getEnquiryConfig } from '@/lib/siteConfig'
import { SwatchDot } from '@/components/SwatchDot'
import { PriceTag } from '@/components/PriceTag'
import { EnquiryForm } from '@/components/EnquiryForm'
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from '@/components/ui/accordion'
import { Eyebrow, SampleTag } from '@/components/layout/PageShell'
import { OutfitColourSwatches } from '@/components/home/sections'
import { cn } from '@/lib/utils'
import { useDevGhosts } from '@/lib/dev-ghosts'
import { DevGhost } from '@/components/DevGhost'
import { useDescription } from './use-description'

export function OptionPicker({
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
                    aria-label={value}
                    title={available ? value : `${value}, sold out`}
                    aria-pressed={selected}
                    disabled={!available}
                    onClick={() => candidate && onChange(candidate)}
                    className={cn(
                      'grid size-11 place-items-center rounded-full border',
                      selected ? 'border-primary' : 'border-transparent',
                      !available && 'cursor-not-allowed opacity-40',
                    )}
                  >
                    <SwatchDot swatch={option.swatches![value]} className="size-[30px]" />
                  </button>
                ) : (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={selected}
                    disabled={!available}
                    onClick={() => candidate && onChange(candidate)}
                    className={cn(
                      'inline-flex min-h-11 items-center gap-2 rounded-full border px-[18px] text-sm',
                      selected ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-foreground hover:border-primary',
                      !available && 'cursor-not-allowed line-through opacity-50',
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

/** Adds the chosen Variant to the Bag, records it for analytics and opens the Bag. */
function useAddVariant(product: Product, variant: Variant | null) {
  const { addToCart, openCart } = useCart()
  const [adding, setAdding] = useState(false)
  const soldOut = !(variant?.availableForSale ?? false)
  // A Variant with no price set (Price on request) can't be added, so nothing sells for $0.
  const onRequest = !!variant && isPriceOnRequest(variant.price)
  const available = !soldOut && !onRequest

  const add = async (quantity: number) => {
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
  /** The Add to bag button's words. */
  const label = soldOut ? 'Sold out' : onRequest ? 'Price on request' : adding ? 'Adding…' : 'Add to bag'
  return { add, adding, available, label }
}

export function AddToBag({ product, variant }: { product: Product; variant: Variant | null }) {
  const [quantity, setQuantity] = useState(1)
  const { add: addVariant, adding, available, label } = useAddVariant(product, variant)
  const add = () => addVariant(quantity)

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
        data-testid="add-to-cart"
        disabled={!available || adding}
        onClick={add}
        className="min-h-12 flex-1 rounded-md bg-primary text-base text-primary-foreground hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-border disabled:text-muted-foreground"
      >
        {label}
      </button>
    </div>
  )
}

/** The bar along the bottom of a phone once the main Add to bag has scrolled away. */
export function StickyAddBar({ product, variant, visible }: { product: Product; variant: Variant | null; visible: boolean }) {
  const { add, adding, available, label } = useAddVariant(product, variant)
  if (!variant) return null
  return (
    <div
      aria-hidden={!visible}
      inert={!visible}
      className={cn(
        'fixed inset-x-0 bottom-0 z-50 border-t border-border bg-card/95 backdrop-blur-md transition-transform duration-300 motion-reduce:transition-none lg:hidden',
        visible ? 'translate-y-0' : 'translate-y-full',
      )}
    >
      <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-3 px-6 py-3">
        <div className="min-w-0 flex-1">
          <p className="truncate font-heading text-lg leading-tight">{product.title}</p>
          <p className="text-sm font-bold">
            <PriceTag price={formatVariantPrice(variant.price)} was={variant.compareAtPrice} />
          </p>
        </div>
        <button
          type="button"
          disabled={!available || adding}
          onClick={() => add(1)}
          className="min-h-11 shrink-0 rounded-md bg-primary px-5 text-[15px] text-primary-foreground hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-border disabled:text-muted-foreground"
        >
          {label}
        </button>
      </div>
    </div>
  )
}

export function Price({ product, variant, className }: { product: Product; variant: Variant | null; className?: string }) {
  return (
    <p className={cn('text-[22px] font-bold', className)}>
      <PriceTag
        price={variant ? formatVariantPrice(variant.price) : formatDisplayPrice(product.price)}
        was={variant ? variant.compareAtPrice : product.price.compareAt}
        wasClassName="ml-2 text-base"
      />
    </p>
  )
}

const rich = 'prose prose-sm max-w-none [overflow-wrap:anywhere]'

/** A headed part of the description, or (when the description has none) the design's sample words. */
function Part({ html, label, sample }: { html: string | undefined; label: string; sample: ReactNode }) {
  if (html) return <div className={rich} dangerouslySetInnerHTML={{ __html: html }} />
  return (
    <>
      <DevGhost kind="block" label={`No \u201c${label}\u201d part in the description`} hint={`Add a bold \u201c${label}\u201d line and the words under it in Shopify.`} />
      {sample}
    </>
  )
}

export function Details({ product }: { product: Product }) {
  // Each accordion shows its own headed part of the Shopify description (description-sections.ts); the opening
  // paragraphs show under the title. Base metal, plating, stones, weight and clasp type are Product metafields
  // (product-fields.ts) and show only when filled in. Where the description has no part for a section, the
  // design's sample words from the Bagh Choker Set stand in, with a Sample tag. On the dev store, faded ghosts
  // mark each missing piece of Shopify data (DevGhost); the live shop never shows them.
  const { sections } = useDescription(product)
  const ghosts = useDevGhosts()
  const filled = new Set(product.specs.map((s) => s.key))
  const emptyFields = PRODUCT_FIELDS.filter((f) => !filled.has(f.key))
  const hasDetails = product.specs.length > 0 || !!sections.details
  return (
    <Accordion type="single" collapsible defaultValue="included">
      <AccordionItem value="included">
        <AccordionTrigger className="min-h-11 text-base">What&rsquo;s included</AccordionTrigger>
        <AccordionContent>
          <Part
            html={sections.included}
            label={"What\u2019s included"}
            sample={
              <>
                <SampleTag />
                <ul className="mt-3 list-disc space-y-1 pl-5">
                  <li>Wide choker with teardrop drops and pearl fringe</li>
                  <li>Matching earrings with pearl drops</li>
                </ul>
              </>
            }
          />
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="details">
        <AccordionTrigger className="min-h-11 text-base">Details and measurements</AccordionTrigger>
        <AccordionContent>
          {(product.specs.length > 0 || (ghosts && emptyFields.length > 0)) && (
            <dl data-testid="product-specs" className="mb-4 grid grid-cols-[max-content_1fr] items-center gap-x-6 gap-y-2">
              {product.specs.map((spec) => (
                <div key={spec.key} className="contents">
                  <dt className="text-muted-foreground">{spec.label}</dt>
                  <dd className="m-0 [overflow-wrap:anywhere]">{spec.value}</dd>
                </div>
              ))}
              {emptyFields.map((f) => (
                <DevGhost key={f.key} kind="field" label={f.name} />
              ))}
            </dl>
          )}
          {sections.details && <div className={rich} dangerouslySetInnerHTML={{ __html: sections.details }} />}
          {!hasDetails && (
            <p className="mt-3">
              <SampleTag className="mr-2" />
              Earrings about 5.6 cm long. Central drop about 5 cm. Choker about 12 cm across when curved.
            </p>
          )}
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="styling">
        <AccordionTrigger className="min-h-11 text-base">Styling</AccordionTrigger>
        <AccordionContent>
          <Part
            html={sections.styling}
            label="Styling"
            sample={
              <>
                <p>
                  <SampleTag className="mr-2" />
                  Pair with a scoop, sweetheart or open neckline so the piece sits cleanly at the throat. Deep green, maroon, cream and
                  antique-gold outfits let it read clearly in photographs.
                </p>
                <OutfitColourSwatches className="mt-4" />
              </>
            }
          />
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="shipping">
        <AccordionTrigger className="min-h-11 text-base">Shipping, returns and care</AccordionTrigger>
        <AccordionContent>
          <Part
            html={sections.care}
            label="Shipping & care"
            sample={
              <p>
                <SampleTag className="mr-2" />
                Store flat in its box, away from water and perfume.
              </p>
            }
          />
          <p className="mt-3">
            Read our <Link to="/policies/shipping" className="text-primary underline">shipping policy</Link> and{' '}
            <Link to="/policies/refund" className="text-primary underline">refund policy</Link>.
          </p>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  )
}

const MOMENT_TAGS = ['Reception', 'Sangeet', 'Deep green outfits', 'Maroon', 'Cream and gold']

/** The Product's Collection above its title, or the sample line from the design when it has none. */
export function CollectionLine({ collection }: { collection: { handle: string; title: string } | null }) {
  if (collection) {
    return (
      <Eyebrow>
        <Link to={`/collections/${collection.handle}`} className="no-underline hover:underline">
          {collection.title} collection
        </Link>
      </Eyebrow>
    )
  }
  return (
    <>
      <Eyebrow className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span>Rang collection · Reception and sangeet</span>
        <SampleTag />
      </Eyebrow>
      <DevGhost kind="block" label="Not in any collection" hint="Add it to a collection in Shopify." />
    </>
  )
}

/** The occasions and outfit colours a piece is made for. Sample words until the store has a field for them. */
export function MomentTags() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ul aria-label="Made for" className="contents">
        {MOMENT_TAGS.map((tag) => (
          <li key={tag} className="rounded-full border border-border bg-card px-3.5 py-1 text-sm">
            {tag}
          </li>
        ))}
      </ul>
      <SampleTag />
    </div>
  )
}

/** Real availability, plus the stakeholder's "Only 2 available" as a sample: the store doesn't share stock counts yet. */
export function StockLine({ available }: { available: boolean }) {
  return (
    <p className="flex flex-wrap items-center gap-2 text-sm">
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

export function SuitMyOutfit() {
  return (
    <Link
      to="/contact#styling"
      className="flex min-h-12 w-full items-center justify-center rounded-md border border-primary text-[15px] text-primary no-underline hover:bg-primary hover:text-primary-foreground"
    >
      Will this suit my outfit?
    </Link>
  )
}

export function InfoRow() {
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
export function Pairing({ product }: { product: Product }) {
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
    <section aria-labelledby="product-pairing" className="mt-20 border-t border-border pt-14">
      <div className="grid items-center gap-8 md:grid-cols-[1fr_1.2fr] md:gap-14">
        <div>
          <Eyebrow>Complete the look</Eyebrow>
          <h2 id="product-pairing" className="mt-3 font-heading text-3xl lg:text-4xl">
            Finish it quietly.
          </h2>
          <p className="mt-3 leading-relaxed text-muted-foreground">One considered pairing, not a wall of unrelated products.</p>
        </div>
        <div className="grid grid-cols-[120px_1fr] items-center gap-5 border border-border bg-card p-4 sm:grid-cols-[160px_1fr]">
          <div className="relative aspect-square overflow-hidden bg-muted">
            {pair.featuredImage && (
              <img src={pair.featuredImage.url} alt="" loading="lazy" data-photo="" className="absolute inset-0 h-full w-full object-cover" />
            )}
          </div>
          <div className="min-w-0">
            {pair.productType && <p className="text-sm text-muted-foreground">{pair.productType}</p>}
            <h3 className="mt-1 font-heading text-xl [overflow-wrap:anywhere]">{pair.title}</h3>
            <p className="mt-1 font-bold">
              <PriceTag price={formatDisplayPrice(pair.price)} was={pair.price.compareAt} />
            </p>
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
              <Link to={`/products/${pair.handle}`} className="inline-flex min-h-11 items-center text-sm text-primary underline">
                View the piece
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export function Ask({ product, variant }: { product: Product; variant: Variant | null }) {
  const [open, setOpen] = useState(false)
  const location = useLocation()
  if (!getEnquiryConfig().enabled) return null
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls="ask-panel"
        onClick={() => setOpen((o) => !o)}
        className="min-h-11 text-sm text-primary underline underline-offset-4"
      >
        Ask about this piece
      </button>
      <div id="ask-panel" hidden={!open}>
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
    </div>
  )
}
