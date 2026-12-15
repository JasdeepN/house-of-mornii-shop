/**
 * Sections taken from the stakeholder's own home and product page mockup (Dec 15).
 * Several hold sample words that the store has no data for yet; each of those carries a
 * "Sample" tag, so the review can tell what is real (prices, photos, the Bag) from what
 * is only for show.
 */
import { Link } from 'react-router-dom'
import { formatDisplayPrice, type ProductSummary } from '@/lib/shopify'
import { cn } from '@/lib/utils'

/** Marks words or a section that is for show only. */
export function SampleTag({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border border-border bg-card px-2.5 py-0.5 text-xs font-normal tracking-normal normal-case text-muted-foreground',
        className,
      )}
    >
      Sample
    </span>
  )
}

/** A small label above a heading. Teal text, never gold: gold text fails contrast on the page. */
export function Eyebrow({ children, className, onTeal = false }: { children: React.ReactNode; className?: string; onTeal?: boolean }) {
  return (
    <p className={cn('text-xs tracking-[0.2em] uppercase', onTeal ? 'text-gold-on-teal' : 'text-primary', className)}>{children}</p>
  )
}

export function AnnouncementStrip() {
  return (
    <p className="bar-teal px-4 py-2.5 text-center text-xs tracking-[0.16em] uppercase">
      Curated South Asian jewellery <span aria-hidden="true">·</span> Prices in CAD <span aria-hidden="true">·</span> Virtual styling
      available
    </p>
  )
}

const PROMISES = [
  { title: 'Curated, not crowded', text: 'Named collections instead of walls of near-identical sets.' },
  { title: 'Honest scale', text: 'Real close-ups and measurements beside every campaign photo.' },
  { title: 'Personal styling', text: 'Send your outfit and get a calm, curated recommendation.' },
  { title: 'Clear before checkout', text: 'CAD prices, delivery and returns shown before you pay.' },
]

export function TrustStrip() {
  return (
    <section aria-label="What we promise" className="border-y border-border bg-card">
      <ul className="mx-auto grid max-w-[1280px] grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        {PROMISES.map((p, i) => (
          <li
            key={p.title}
            className={cn(
              'px-6 py-6 text-center',
              i > 0 && 'border-t border-border sm:border-t-0',
              i % 2 === 1 && 'sm:border-l',
              i >= 2 && 'sm:border-t lg:border-t-0',
              i === 2 && 'lg:border-l',
            )}
          >
            <p className="font-heading text-lg text-primary">{p.title}</p>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{p.text}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** A product photo on its square panel, or an empty panel while the catalog loads. */
function PanelPhoto({ product, className, fit = 'contain' }: { product?: ProductSummary; className?: string; fit?: 'contain' | 'cover' }) {
  const image = product?.featuredImage
  return (
    <div className={cn('relative overflow-hidden bg-muted', className)}>
      {image && (
        <img
          src={image.url}
          alt=""
          loading="lazy"
          className={cn('absolute inset-0 h-full w-full', fit === 'cover' ? 'object-cover' : 'object-contain p-[10%]')}
        />
      )}
    </div>
  )
}

const OCCASIONS = [
  { name: 'Bridal', text: 'The complete picture, styled as you will wear it.' },
  { name: 'Reception', text: 'Colour, movement and detail after dark.' },
  { name: 'Sangeet', text: 'Pieces that move when you do.' },
  { name: 'Festive guest', text: 'Quiet radiance for celebrations.' },
]

/** Four doors into the shop. The store has no occasion filter yet, so each opens the whole shop. */
export function OccasionDoors({ products }: { products: ProductSummary[] }) {
  return (
    <section aria-labelledby="mockup-occasions" className="mx-auto max-w-[1280px] px-6 py-16 md:px-16 md:py-20">
      <div className="mb-9 flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <div>
          <Eyebrow>Begin with the moment</Eyebrow>
          <h2 id="mockup-occasions" className="mt-3 font-heading text-3xl lg:text-[44px] lg:leading-[1.1]">
            Shop by occasion <SampleTag className="ml-2 align-middle" />
          </h2>
        </div>
        <p className="max-w-[46ch] leading-relaxed text-muted-foreground">
          Four clear doors into the house. No overwhelming catalogue, no sale banners, no pressure to decide before you are ready.
        </p>
      </div>
      <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-5">
        {OCCASIONS.map((o, i) => (
          <li key={o.name}>
            <Link to="/shop" className="group block no-underline">
              <PanelPhoto product={products[i % Math.max(products.length, 1)]} className="aspect-[4/5]" />
              <span className="bar-teal block px-4 py-4">
                <span className="block font-heading text-xl md:text-2xl">{o.name}</span>
                <span className="mt-1 block text-sm leading-snug">{o.text}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

const COLLECTIONS = [
  { name: 'Noor', meaning: 'Light', text: 'Clear stones in warm gold-tone, for the quiet end of the celebration.' },
  { name: 'Rang', meaning: 'Colour', text: 'Gold-tone filigree, coloured drops and pearl for reception and sangeet nights.' },
  { name: 'Heer', meaning: 'Bridal', text: 'Moonlight-soft pearls and clear stones, styled fully as a bride will wear them.' },
]

/** Three named collections. The names are the stakeholder's; each shows a real piece and price from the catalog. */
export function NamedCollections({ products, linkBase }: { products: ProductSummary[]; linkBase: string }) {
  return (
    <section aria-labelledby="mockup-collections" className="bg-card">
      <div className="mx-auto max-w-[1280px] px-6 py-16 md:px-16 md:py-20">
        <div className="mb-9 flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
          <div>
            <Eyebrow>The collections</Eyebrow>
            <h2 id="mockup-collections" className="mt-3 font-heading text-3xl lg:text-[44px] lg:leading-[1.1]">
              Named. Curated. Recognisable. <SampleTag className="ml-2 align-middle" />
            </h2>
          </div>
          <p className="max-w-[46ch] leading-relaxed text-muted-foreground">
            One house look across the site, so the brand is remembered even when a single piece sells out.
          </p>
        </div>
        <ul className="grid gap-6 md:grid-cols-3">
          {COLLECTIONS.map((c, i) => {
            const piece = products[i]
            return (
              <li key={c.name} className="flex flex-col border border-border bg-background">
                <PanelPhoto product={piece} className="aspect-[4/5]" />
                <div className="flex flex-1 flex-col p-6">
                  <Eyebrow>
                    {c.name} <span aria-hidden="true">·</span> {c.meaning}
                  </Eyebrow>
                  <h3 className="mt-2 font-heading text-2xl [overflow-wrap:anywhere]">{piece?.title ?? `${c.name} collection`}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{c.text}</p>
                  {piece && <p className="mt-3 font-bold">{formatDisplayPrice(piece.price)}</p>}
                  <Link
                    to={piece ? `${linkBase}/products/${piece.handle}` : '/shop'}
                    className="mt-3 inline-flex min-h-11 items-center text-sm tracking-[0.12em] text-primary uppercase underline underline-offset-[5px]"
                  >
                    View the {c.name} collection
                  </Link>
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}

const OUTFIT_COLOURS = [
  { name: 'Deep green', color: 'oklch(0.38 0.07 160)' },
  { name: 'Maroon', color: 'oklch(0.35 0.11 20)' },
  { name: 'Cream', color: 'oklch(0.94 0.03 85)' },
  { name: 'Antique gold', color: 'oklch(0.68 0.10 80)' },
]

export function OutfitColourSwatches({ className }: { className?: string }) {
  return (
    <ul aria-label="Outfit colours it suits" className={cn('flex flex-wrap gap-3', className)}>
      {OUTFIT_COLOURS.map((c) => (
        <li key={c.name} className="flex items-center gap-2 text-sm">
          <span aria-hidden="true" className="size-7 border border-border" style={{ background: c.color }} />
          {c.name}
        </li>
      ))}
    </ul>
  )
}

/** The "complete the look" editorial block: a large photo beside the styling offer. */
export function CompleteTheLook({ product }: { product?: ProductSummary }) {
  return (
    <section aria-labelledby="mockup-look" className="grid bg-muted md:grid-cols-[1.05fr_0.95fr]">
      <PanelPhoto product={product} className="aspect-square md:aspect-auto md:min-h-[560px]" />
      <div className="self-center px-6 py-14 md:px-[9%]">
        <Eyebrow>Complete the look</Eyebrow>
        <h2 id="mockup-look" className="mt-3 font-heading text-3xl lg:text-[44px] lg:leading-[1.1]">
          Chosen for your outfit, not pulled from a wall.
        </h2>
        <p className="mt-5 text-lg leading-relaxed">
          Send a photo of your outfit and the date you need it. We reply with a small, curated recommendation: the set, the earrings
          or passa that completes it, and why it works with your neckline and colours.
        </p>
        <OutfitColourSwatches className="mt-6" />
        <Link
          to="/contact#styling"
          className="mt-8 inline-flex min-h-12 items-center rounded-md bg-primary px-7 text-[15px] text-primary-foreground no-underline hover:bg-primary-hover"
        >
          Book virtual styling
        </Link>
        <p className="mt-3 text-sm text-muted-foreground">
          Sending a photo isn&rsquo;t built yet; the button opens the styling request on the Contact page.
        </p>
      </div>
    </section>
  )
}

export function StylingInvite() {
  return (
    <section aria-labelledby="mockup-styling" className="bar-teal px-6 py-16 text-center md:py-20">
      <Eyebrow onTeal>Personal, without the pressure</Eyebrow>
      <h2 id="mockup-styling" className="mx-auto mt-3 max-w-[22ch] font-heading text-3xl lg:text-[44px] lg:leading-[1.1]">
        Not sure which set is yours?
      </h2>
      <p className="mx-auto mt-5 max-w-[60ch] text-lg leading-relaxed">
        Book a virtual styling conversation or send your outfit photo. You get a calm recommendation, honest scale guidance and direct
        links, never a crowded counter or a forced decision.
      </p>
      <Link
        to="/contact#styling"
        className="mt-8 inline-flex min-h-12 items-center border border-gold-on-teal px-7 text-[15px] no-underline hover:bg-[oklch(1_0_0/0.08)]"
      >
        Ask for styling help
      </Link>
    </section>
  )
}
