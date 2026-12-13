import type { OptionSwatch } from '@/lib/shopify'
import { cn } from '@/lib/utils'

/** A round sample of an option value's colour or texture, as set in Shopify. Decorative: the value's name sits beside it. */
export function SwatchDot({ swatch, className }: { swatch: OptionSwatch; className?: string }) {
  const image = swatch.imageUrl?.startsWith('https://') ? `url("${swatch.imageUrl.replace(/["\\]/g, encodeURIComponent)}")` : undefined
  return (
    <span
      aria-hidden="true"
      data-testid="swatch"
      className={cn(
        'inline-block size-5 shrink-0 rounded-full bg-cover bg-center shadow-[inset_0_0_0_1px_oklch(0_0_0/0.18)]',
        className,
      )}
      style={{ backgroundColor: swatch.color ?? undefined, backgroundImage: image }}
    />
  )
}
