import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useProductListing, useShopBrand, viewListing, type ProductSummary } from '@/lib/shopify'
import { ProductCard } from '@/components/ProductCard'
import { useSEO } from '@/hooks/useSEO'
import { cn } from '@/lib/utils'
import type { HomeLayout } from './versions'
import {
  AnnouncementStrip,
  CompleteTheLook,
  Eyebrow,
  NamedCollections,
  OccasionDoors,
  StylingInvite,
  TrustStrip,
} from './sections'

interface HeroImage {
  url: string
  alt: string
  /** A Brand cover photo fills its frame; a Product photo is shown whole. */
  fit: 'cover' | 'contain'
}

const EYEBROW = 'Rang collection · Reception and sangeet'
const HEADLINE = 'Regal. Radiant. Modern.'
const LEAD = 'Heritage-inspired jewellery for receptions, sangeets and celebrations, curated calmly and chosen with confidence.'

function useHeroImage(products: ProductSummary[]): HeroImage | null {
  const { coverImage } = useShopBrand()
  if (coverImage) return { url: coverImage.url, alt: '', fit: 'cover' }
  const first = products.find((p) => p.featuredImage)?.featuredImage
  return first ? { url: first.url, alt: '', fit: 'contain' } : null
}

function HeroPicture({ image, className }: { image: HeroImage | null; className?: string }) {
  return (
    <div className={cn('relative overflow-hidden bg-muted', className)}>
      {image && (
        <img
          src={image.url}
          alt={image.alt}
          fetchPriority="high"
          className={cn('absolute inset-0 h-full w-full', image.fit === 'cover' ? 'object-cover' : 'object-contain p-[8%]')}
        />
      )}
    </div>
  )
}

// ─── Featured pieces ─────────────────────────────────────────────────────────

type TabStyle = 'underline' | 'pill' | 'serif'

function useFeatured() {
  const listing = useProductListing({ pageSize: 24 })
  const [type, setType] = useState<string | null>(null)
  // The three most common Product types, so the tabs follow the catalog (Necklaces, Earrings, Sets in the brief).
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

function FeaturedTabs({
  style,
  types,
  type,
  onChange,
}: {
  style: TabStyle
  types: string[]
  type: string | null
  onChange: (type: string | null) => void
}) {
  const options: { label: string; value: string | null }[] = [{ label: 'All', value: null }, ...types.map((t) => ({ label: t, value: t }))]
  return (
    <div
      role="group"
      aria-label="Show pieces by type"
      className={cn(
        'flex flex-wrap items-center',
        style === 'underline' && 'gap-x-7',
        style === 'pill' && 'justify-center gap-3',
        style === 'serif' && 'justify-center gap-x-5 gap-y-2',
      )}
    >
      {options.map((option, i) => {
        const selected = option.value === type
        return (
          <span key={option.label} className="flex items-center gap-5">
            {style === 'serif' && i > 0 && <Diamond />}
            <button
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(option.value)}
              className={cn(
                'min-h-11 transition-colors',
                style === 'underline' &&
                  (selected
                    ? '-mb-px border-b-2 border-primary font-bold text-foreground'
                    : 'border-b-2 border-transparent text-muted-foreground hover:text-foreground'),
                style === 'pill' &&
                  cn(
                    'rounded-full border px-5',
                    selected ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground hover:border-primary',
                  ),
                style === 'serif' &&
                  cn(
                    'font-heading text-[22px]',
                    selected ? 'border-b border-primary text-foreground' : 'border-b border-transparent text-muted-foreground hover:text-foreground',
                  ),
              )}
            >
              {option.label}
            </button>
          </span>
        )
      })}
    </div>
  )
}

function Diamond() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" className="shrink-0 text-gold">
      <path d="M5 0.8 9.2 5 5 9.2 0.8 5z" fill="none" stroke="currentColor" />
    </svg>
  )
}

function FeaturedGrid({ featured, linkBase }: { featured: ReturnType<typeof useFeatured>; linkBase: string }) {
  const { listing, shown } = featured
  if (listing.error) {
    return <p className="py-12 text-center text-muted-foreground">The pieces could not load. Refresh the page to try again.</p>
  }
  if (listing.isLoading) {
    return (
      <div className="grid grid-cols-2 gap-4 min-[1101px]:grid-cols-3 min-[761px]:gap-7" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <div key={i} className="aspect-square animate-pulse rounded-[22px] bg-muted" />
        ))}
      </div>
    )
  }
  return (
    <div className="grid grid-cols-2 gap-4 min-[1101px]:grid-cols-3 min-[761px]:gap-7">
      {shown.map((product, i) => (
        <ProductCard key={product.id} product={product} index={i} linkBase={linkBase} />
      ))}
    </div>
  )
}

function Buttons({ onTeal = false }: { onTeal?: boolean }) {
  return (
    <div className="mt-9 flex flex-wrap items-center gap-3">
      <Link
        to="/shop"
        className={cn(
          'inline-flex min-h-12 items-center rounded-md px-7 text-[15px] no-underline',
          onTeal ? 'bg-[oklch(0.941_0.020_74.7)] text-primary hover:bg-white' : 'bg-primary text-primary-foreground hover:bg-primary-hover',
        )}
      >
        Shop the sets
      </Link>
      <Link
        to="/collections"
        className={cn(
          'inline-flex min-h-12 items-center rounded-md border px-7 text-[15px] no-underline',
          onTeal ? 'border-gold-on-teal hover:bg-[oklch(1_0_0/0.08)]' : 'border-primary text-primary hover:bg-card',
        )}
      >
        Explore collections
      </Link>
    </div>
  )
}

// ─── The three heroes ────────────────────────────────────────────────────────

/** The stakeholder's own hero: a wide photo that fades into the page behind the words. */
function WindowHero({ image }: { image: HeroImage | null }) {
  // Phones keep the desktop idea: the words sit on cream over the bottom of the photo, which fades into
  // the page, instead of the photo standing alone above the headline.
  return (
    <section data-hero="window" className="relative flex min-h-[clamp(640px,165vw,780px)] flex-col justify-end md:block md:min-h-[640px]">
      <HeroPicture
        image={image}
        className="absolute inset-x-0 top-0 bottom-[38%] md:inset-y-0 md:right-0 md:bottom-0 md:left-[30%]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 md:hidden"
        style={{
          background:
            'linear-gradient(0deg, var(--color-background) 0%, var(--color-background) 44%, color-mix(in oklch, var(--color-background) 70%, transparent) 54%, transparent 66%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden md:block"
        style={{
          background:
            'linear-gradient(90deg, var(--color-background) 0%, var(--color-background) 34%, color-mix(in oklch, var(--color-background) 75%, transparent) 46%, transparent 62%)',
        }}
      />
      <div className="relative mx-auto w-full max-w-[1280px] px-6 pt-12 pb-12 md:flex md:min-h-[640px] md:items-center md:px-16">
        <div className="max-w-[520px]">
          <Eyebrow>{EYEBROW}</Eyebrow>
          <h1 className="mt-5 font-heading text-[clamp(2.75rem,6vw,5rem)] leading-[1.02]">{HEADLINE}</h1>
          <p className="mt-6 max-w-[42ch] text-lg leading-relaxed">{LEAD}</p>
          <Buttons />
        </div>
      </div>
    </section>
  )
}

function SalonHero({ image }: { image: HeroImage | null }) {
  return (
    // Phones keep the desktop idea: the teal panel sits over the photo rather than under it.
    <section data-hero="salon" className="relative flex min-h-[clamp(640px,165vw,780px)] flex-col justify-end md:block md:h-[640px] md:min-h-0">
      <HeroPicture image={image} className="absolute inset-x-0 top-0 bottom-[30%] md:inset-0" />
      <div className="relative mx-auto w-full max-w-[1280px] px-4 pb-4 md:h-full md:px-16 md:py-16">
        <div className="bar-teal flex flex-col justify-center px-6 py-10 md:h-full md:max-w-[540px] md:px-12 md:py-12">
          <Eyebrow onTeal>{EYEBROW}</Eyebrow>
          <h1 className="mt-6 font-heading text-[clamp(2.5rem,5vw,3.75rem)] leading-[1.04]">{HEADLINE}</h1>
          <p className="mt-5 max-w-[40ch] text-[17px] leading-relaxed">{LEAD}</p>
          <Buttons onTeal />
        </div>
      </div>
    </section>
  )
}

function ArchHero({ image }: { image: HeroImage | null }) {
  return (
    <section className="mx-auto grid max-w-[1280px] items-center justify-items-center gap-10 px-6 py-12 text-center md:grid-cols-[1fr_auto_1fr] md:gap-16 md:px-16 md:py-16 md:text-left">
      <div className="md:justify-self-end md:text-right">
        <Eyebrow>{EYEBROW}</Eyebrow>
        <h1 className="mt-4 max-w-[9ch] font-heading text-[clamp(2.5rem,4.8vw,3.625rem)] leading-[1.08] max-md:mx-auto md:ml-auto">
          {HEADLINE}
        </h1>
      </div>
      <div className="relative w-[min(380px,78vw)]">
        <div aria-hidden="true" className="absolute -inset-3.5 rounded-t-full border border-gold" />
        <HeroPicture image={image} className="aspect-[4/5] rounded-t-full" />
      </div>
      <div className="md:justify-self-start">
        <p className="max-w-[30ch] text-lg leading-relaxed">{LEAD}</p>
        <div className="flex justify-center md:justify-start">
          <Buttons />
        </div>
      </div>
    </section>
  )
}

// ─── Page ────────────────────────────────────────────────────────────────────

export function MockupHome({ layout, linkBase }: { layout: HomeLayout; linkBase: string }) {
  useSEO({ noindex: true })
  const featured = useFeatured()
  const products = featured.listing.products
  const image = useHeroImage(products)
  const withPhotos = products.filter((p) => p.featuredImage)

  const tabs = (style: TabStyle) => (
    <FeaturedTabs style={style} types={featured.types} type={featured.type} onChange={featured.setType} />
  )

  return (
    <div className="pb-4">
      <AnnouncementStrip />
      {layout === 'window' && <WindowHero image={image} />}
      {layout === 'salon' && <SalonHero image={image} />}
      {layout === 'arch' && <ArchHero image={image} />}

      <TrustStrip />
      <OccasionDoors products={withPhotos} />
      <NamedCollections products={withPhotos} linkBase={linkBase} />
      <CompleteTheLook product={withPhotos[3] ?? withPhotos[0]} />

      <section aria-labelledby="mockup-featured" className="mx-auto max-w-[1280px] px-4 pt-16 pb-20 md:px-16 md:pt-20">
        {layout === 'window' && (
          <div className="mb-8 flex flex-wrap items-end justify-between gap-x-6 border-b border-border">
            <h2 id="mockup-featured" className="mb-3 font-heading text-3xl lg:text-4xl">
              Featured pieces
            </h2>
            {tabs('underline')}
          </div>
        )}
        {layout === 'salon' && (
          <div className="mb-10">
            <h2 id="mockup-featured" className="mb-7 text-center font-heading text-3xl lg:text-[40px]">
              Featured pieces
            </h2>
            {tabs('pill')}
          </div>
        )}
        {layout === 'arch' && (
          <div className="mb-10">
            <h2 id="mockup-featured" className="sr-only">
              Featured pieces
            </h2>
            {tabs('serif')}
          </div>
        )}
        <FeaturedGrid featured={featured} linkBase={linkBase} />
      </section>

      <StylingInvite />
    </div>
  )
}
