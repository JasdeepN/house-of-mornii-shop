import type { useFeatured } from './useFeatured'
import { ProductCard } from '@/components/ProductCard'
import { Container } from '@/components/layout/PageShell'

export function FeaturedPieces({ featured }: { featured: ReturnType<typeof useFeatured> }) {
  const { listing, types, type, setType, shown } = featured
  const options = [{ label: 'All', value: null as string | null }, ...types.map((t) => ({ label: t, value: t as string | null }))]
  return (
    <section aria-labelledby="home-featured">
      <Container className="py-16 md:py-20">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-x-6 border-b border-border">
          <h2 id="home-featured" className="mb-3 font-heading text-3xl lg:text-4xl">
            Featured pieces
          </h2>
          <div role="group" aria-label="Show pieces by type" className="flex flex-wrap items-center gap-x-7">
            {options.map((option) => {
              const selected = option.value === type
              return (
                <button
                  key={option.label}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setType(option.value)}
                  className={
                    selected
                      ? '-mb-px min-h-11 min-w-11 border-b-2 border-primary font-bold text-foreground'
                      : 'min-h-11 min-w-11 border-b-2 border-transparent text-muted-foreground transition-colors hover:text-foreground'
                  }
                >
                  {option.label}
                </button>
              )
            })}
          </div>
        </div>
        {listing.error ? (
          <p className="py-12 text-center text-muted-foreground">The pieces could not load. Refresh the page to try again.</p>
        ) : listing.isLoading ? (
          <div className="grid grid-cols-2 gap-4 min-[761px]:gap-7 min-[1101px]:grid-cols-3" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="aspect-square animate-pulse rounded-[22px] bg-muted" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 min-[761px]:gap-7 min-[1101px]:grid-cols-3">
            {shown.map((product, i) => (
              <ProductCard key={product.id} product={product} index={i} />
            ))}
          </div>
        )}
      </Container>
    </section>
  )
}
