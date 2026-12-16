import { Link } from 'react-router-dom'
import { useShopBrand, type ProductSummary } from '@/lib/shopify'
import { Eyebrow } from '@/components/layout/PageShell'
import { cn } from '@/lib/utils'

interface HeroImage {
  url: string
  alt: string
  /** A Brand cover photo fills its frame; a Product photo is shown whole. */
  fit: 'cover' | 'contain'
}

const EYEBROW = 'Rang collection · Reception and sangeet'
const HEADLINE = 'Regal. Radiant. Modern.'
const LEAD = 'Heritage-inspired jewellery for receptions, sangeets and celebrations, curated calmly and chosen with confidence.'

/** The Brand cover image from Shopify's brand settings, or else the first Product photo. */
function useHeroImage(products: ProductSummary[]): HeroImage | null {
  const { coverImage } = useShopBrand()
  if (coverImage) return { url: coverImage.url, alt: '', fit: 'cover' }
  const first = products.find((p) => p.featuredImage)?.featuredImage
  return first ? { url: first.url, alt: '', fit: 'contain' } : null
}

/**
 * The "Cream window" hero: a wide photo that fades into the page behind the words.
 * Phones keep the same idea: the words sit on cream over the bottom of the photo,
 * instead of the photo standing alone above the headline.
 */
export function HomeHero({ products }: { products: ProductSummary[] }) {
  const image = useHeroImage(products)
  return (
    <section data-hero="window" className="relative flex min-h-[clamp(640px,165vw,780px)] flex-col justify-end md:block md:min-h-[640px]">
      <div className="absolute inset-x-0 top-0 bottom-[38%] overflow-hidden bg-muted md:inset-y-0 md:right-0 md:bottom-0 md:left-[30%]">
        {image && (
          <img
            src={image.url}
            alt={image.alt}
            fetchPriority="high"
            data-photo=""
            className={cn('absolute inset-0 h-full w-full', image.fit === 'cover' ? 'object-cover' : 'object-contain p-[8%]')}
          />
        )}
      </div>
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
      <div className="relative mx-auto w-full max-w-[1280px] px-6 py-12 md:flex md:min-h-[640px] md:items-center lg:px-16">
        <div className="max-w-[520px]">
          <Eyebrow>{EYEBROW}</Eyebrow>
          <h1 className="mt-5 font-heading text-[clamp(2.75rem,6vw,5rem)] leading-[1.02]">{HEADLINE}</h1>
          <p className="mt-6 max-w-[42ch] text-lg leading-relaxed">{LEAD}</p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Link
              to="/shop"
              className="inline-flex min-h-12 items-center rounded-md bg-primary px-7 text-[15px] text-primary-foreground no-underline hover:bg-primary-hover"
            >
              Shop the sets
            </Link>
            <Link
              to="/collections"
              className="inline-flex min-h-12 items-center rounded-md border border-primary px-7 text-[15px] text-primary no-underline hover:bg-card"
            >
              Explore collections
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
