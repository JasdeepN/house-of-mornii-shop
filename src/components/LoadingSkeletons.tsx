import { Container } from '@/components/layout/PageShell'

/** A soft block that stands where content will appear; it pulses only when motion is allowed. */
function Block({ className }: { className: string }) {
  return <div aria-hidden="true" className={`rounded-[10px] bg-muted motion-safe:animate-pulse ${className}`} />
}

/**
 * Card-shaped placeholders in the product grid's layout, shown while a listing loads, so the page keeps
 * its shape instead of showing a "Loading" message. Screen readers hear `label`.
 */
export function ProductGridSkeleton({ count = 6, label = 'Loading products' }: { count?: number; label?: string }) {
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">{label}</span>
      <div className="grid grid-cols-3 gap-[22px] max-[1100px]:grid-cols-2 max-[760px]:gap-3">
        {Array.from({ length: count }, (_, i) => (
          <div
            key={i}
            aria-hidden="true"
            className="rounded-[18px] bg-card p-1.5 pb-3.5 min-[761px]:rounded-[22px] min-[761px]:p-2.5 min-[761px]:pb-[18px]"
          >
            <Block className="aspect-square min-[761px]:rounded-2xl" />
            <div className="px-1 pt-3 min-[761px]:px-2 min-[761px]:pt-4">
              <Block className="h-3 w-1/3" />
              <Block className="mt-3 h-5 w-3/4" />
              <Block className="mt-3 h-4 w-1/4" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/** The product page's two columns (photo, then title, price and button) while the piece loads. */
export function ProductPageSkeleton() {
  return (
    <div role="status" aria-busy="true" className="pt-6 pb-24 md:pt-8">
      <span className="sr-only">Loading the piece</span>
      <Container>
        <Block className="mb-4 h-4 w-48" />
        <div className="grid items-start gap-10 lg:grid-cols-[7fr_5fr] lg:gap-16">
          <Block className="aspect-square w-full rounded-2xl" />
          <div className="flex flex-col gap-4">
            <Block className="h-3 w-32" />
            <Block className="h-10 w-3/4" />
            <Block className="h-6 w-24" />
            <Block className="h-16 w-full" />
            <Block className="h-12 w-full rounded-full" />
          </div>
        </div>
      </Container>
    </div>
  )
}
