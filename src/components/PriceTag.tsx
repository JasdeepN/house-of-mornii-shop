import { formatMoney, type ShopifyMoney } from '@/lib/shopify'
import { cn } from '@/lib/utils'

interface PriceTagProps {
  /** The price as the Shopper should read it, already formatted ("$49.00", "From $20.00"). */
  price: string
  /** Shopify's compare-at price when the piece is on sale, else null. */
  was: ShopifyMoney | null
  wasClassName?: string
}

/**
 * Every price on the site: the current price, then Shopify's compare-at price struck through when the
 * piece is on sale. One component, so a sale shows the same way on cards, the product page, search,
 * quick add and the pairing. The struck price is read as "was $X" by screen readers.
 * It renders inline, so the price is the first span inside whatever holds it (e2e reads it that way).
 */
export function PriceTag({ price, was, wasClassName }: PriceTagProps) {
  return (
    <>
      <span>{price}</span>
      {was && (
        <s className={cn('ml-[0.45em] font-normal text-muted-foreground line-through', wasClassName)}>
          <span className="sr-only">was </span>
          {formatMoney(was)}
        </s>
      )}
    </>
  )
}
