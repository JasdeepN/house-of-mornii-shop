import { formatMoney, type ShopifyCartLine } from '@/lib/shopify'
import { cn } from '@/lib/utils'

/**
 * A Bag line's price: the line total from Shopify's cart, with the price of one piece under it when
 * the Shopper has more than one, so "2 × $49" reads as "$98.00 / $49.00 each".
 */
export function LinePrice({ line, className }: { line: ShopifyCartLine; className?: string }) {
  return (
    <div className={cn('flex flex-col items-end text-right', className)}>
      <span className="font-bold text-foreground">{formatMoney(line.cost.totalAmount)}</span>
      {line.quantity > 1 && (
        <span className="text-xs text-muted-foreground">{formatMoney(line.cost.amountPerQuantity)} each</span>
      )}
    </div>
  )
}
