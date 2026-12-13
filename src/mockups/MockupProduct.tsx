import { useMemo, useState } from 'react'
import { Link, useParams, useLocation } from 'react-router-dom'
import { Minus, Plus, ArrowsOut } from '@phosphor-icons/react'
import {
  useProduct,
  formatMoney,
  formatDisplayPrice,
  defaultVariant,
  variantWithOption,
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
import { EnquiryForm } from '@/components/EnquiryForm'
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from '@/components/ui/accordion'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import type { ProductLayout } from './versions'

/** Swatch colours for common metal and stone names; options with any other value show as named buttons. */
const SWATCHES: Record<string, string> = {
  gold: 'oklch(0.78 0.11 85)',
  'yellow gold': 'oklch(0.78 0.11 85)',
  silver: 'oklch(0.86 0.005 250)',
  'rose gold': 'oklch(0.78 0.06 40)',
  pearl: 'oklch(0.95 0.01 90)',
  red: 'oklch(0.5 0.17 25)',
  maroon: 'oklch(0.38 0.11 20)',
  green: 'oklch(0.5 0.12 155)',
  emerald: 'oklch(0.5 0.12 165)',
  blue: 'oklch(0.48 0.13 255)',
  pink: 'oklch(0.78 0.09 0)',
  white: 'oklch(0.97 0.005 90)',
  black: 'oklch(0.2 0.01 250)',
}

const isColourOption = (name: string) => /colou?r|metal|finish/i.test(name)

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
        const asSwatches =
          swatches && isColourOption(option.name) && option.values.every((v) => SWATCHES[v.toLowerCase()])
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
                    <span
                      className="size-[30px] rounded-full shadow-[inset_0_0_0_1px_oklch(0_0_0/0.15)]"
                      style={{ background: SWATCHES[value.toLowerCase()] }}
                    />
                  </button>
                ) : (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => candidate && onChange(candidate)}
                    className={cn(
                      'min-h-11 rounded-full border px-[18px] text-sm',
                      selected ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-foreground hover:border-primary',
                      !available && 'line-through opacity-50',
                    )}
                  >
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
  // Measurements, Set includes and Care (#31) need Product metafields that the store doesn't have yet, so they are left out.
  return (
    <Accordion type="single" collapsible defaultValue={product.descriptionHtml ? 'details' : undefined}>
      {product.descriptionHtml && (
        <AccordionItem value="details">
          <AccordionTrigger className="min-h-11 text-base">Details</AccordionTrigger>
          <AccordionContent>
            <div
              className="prose prose-sm max-w-none [overflow-wrap:anywhere]"
              dangerouslySetInnerHTML={{ __html: sanitizeRichText(product.descriptionHtml) }}
            />
          </AccordionContent>
        </AccordionItem>
      )}
      <AccordionItem value="shipping">
        <AccordionTrigger className="min-h-11 text-base">Shipping and returns</AccordionTrigger>
        <AccordionContent>
          <p>
            Read our <Link to="/policies/shipping" className="text-primary underline">shipping policy</Link> and{' '}
            <Link to="/policies/refund" className="text-primary underline">refund policy</Link>.
          </p>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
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

  const images = variant?.image && !product.images.some((i) => i.url === variant.image?.url) ? [variant.image, ...product.images] : product.images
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
            <ProductGallery images={images} title={product.title} />
          </div>
          <div className="flex min-w-0 flex-col gap-5 lg:sticky lg:top-28">
            <div>
              {product.productType && <p className="text-sm text-muted-foreground">{product.productType}</p>}
              <h1 className="mt-2 font-heading text-[clamp(2rem,3.5vw,2.625rem)] leading-[1.1] [overflow-wrap:anywhere]">{product.title}</h1>
              <Price product={product} variant={variant} className="mt-3" />
            </div>
            {product.description && <p className="line-clamp-3 leading-relaxed">{product.description}</p>}
            <OptionPicker product={product} variant={variant} onChange={setChosen} swatches />
            <p className="flex items-center gap-2 text-sm">
              <span aria-hidden="true" className={cn('size-2 rounded-full', available ? 'bg-primary' : 'bg-border')} />
              {available ? 'In stock' : 'Sold out'}
            </p>
            <AddToBag product={product} variant={variant} />
            <div className="flex flex-wrap gap-x-6 text-sm">
              <Link to="/policies/shipping" className="inline-flex min-h-11 items-center text-primary underline">Delivery</Link>
              <Link to="/policies/refund" className="inline-flex min-h-11 items-center text-primary underline">Returns</Link>
              <Ask product={product} variant={variant} asButton={false} />
            </div>
            <Details product={product} />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-[1280px] px-6 pt-6 pb-24 md:px-16">
      {crumbs}
      <div className="grid items-start gap-10 lg:grid-cols-[1fr_460px] lg:gap-14">
        <div className="min-w-0">
          <JewelBoxGallery images={images} title={product.title} />
        </div>
        <div className="m-1.5 min-w-0 border border-gold bg-card px-6 pt-10 pb-7 outline outline-1 outline-offset-[5px] outline-gold md:px-9 lg:sticky lg:top-28">
          <Ornament />
          <h1 className="text-center font-heading text-[clamp(1.875rem,3vw,2.25rem)] leading-[1.12] [overflow-wrap:anywhere]">{product.title}</h1>
          {product.productType && <p className="mt-2 text-center text-sm text-muted-foreground">{product.productType}</p>}
          <Price product={product} variant={variant} className="mt-4 text-center" />
          {product.description && <p className="mt-5 line-clamp-4 text-[15px] leading-relaxed">{product.description}</p>}
          <div className="mt-6">
            <OptionPicker product={product} variant={variant} onChange={setChosen} swatches={false} />
          </div>
          <div className="mt-6">
            <AddToBag product={product} variant={variant} />
          </div>
          <p className="mt-2 flex flex-wrap items-center justify-center gap-x-2 text-sm">
            <span>{available ? 'In stock' : 'Sold out'}</span>
            <span aria-hidden="true">·</span>
            <Link to="/policies/shipping" className="inline-flex min-h-11 items-center text-primary underline">Delivery</Link>
            <span aria-hidden="true">·</span>
            <Link to="/policies/refund" className="inline-flex min-h-11 items-center text-primary underline">Returns</Link>
          </p>
          <div className="mt-3">
            <Ask product={product} variant={variant} asButton />
          </div>
          <div className="mt-4">
            <Details product={product} />
          </div>
        </div>
      </div>
    </div>
  )
}
