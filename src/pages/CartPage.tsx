import { Link } from 'react-router-dom'
import { Trash, Plus, Minus, ShoppingBag } from '@phosphor-icons/react'
import { useCart } from '@/context/CartContext'
import { formatMoney, flattenEdges } from '@/lib/shopify'
import type { ShopifyCartLine } from '@/lib/shopify'
import { TrustBadges, PaymentIcons } from '@/components/TrustBadges'
import { useSEO } from '@/hooks/useSEO'
import { trackBeginCheckout } from '@/lib/analytics'
import { checkoutLink, isValidCheckoutUrl } from '@/lib/cart'
import { useCustomerSession } from '@/lib/customer'
import { PageShell } from '@/components/layout/PageShell'
import { primaryButtonClass, textLinkClass } from '@/components/layout/styles'
import { cn } from '@/lib/utils'

function CartLineItem({ line }: { line: ShopifyCartLine }) {
  const { updateLineItem, removeLineItem, isLoading } = useCart()
  const variant = line.merchandise
  const image = variant.image

  return (
    <li className="flex gap-4 border-b border-border py-6">
      {/* Image */}
      <div className="size-24 shrink-0 overflow-hidden bg-muted">
        {image ? (
          <img
            src={`${image.url}&width=160`}
            alt={image.altText || variant.title}
            className="h-full w-full object-contain p-[6%]"
          />
        ) : (
          <div
            className="w-full h-full flex items-center justify-center bg-secondary"
          >
            <ShoppingBag size={20} className="text-muted-foreground" />
          </div>
        )}
      </div>

      {/* Details */}
      <div className="flex-1 flex flex-col justify-between min-w-0">
        <div>
          <Link
            to={`/products/${variant.product.handle}`}
            className="font-heading text-xl leading-tight no-underline line-clamp-2 hover:underline max-[768px]:py-2"
          >
            {variant.product.title}
          </Link>
          {variant.title !== 'Default Title' && (
            <p className="mt-0.5 text-sm text-muted-foreground">
              {variant.title}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-2 mt-2">
          {/* Quantity Controls */}
          <div className="flex items-center gap-2">
            <button
              onClick={() =>
                line.quantity > 1
                  ? updateLineItem(line.id, line.quantity - 1)
                  : removeLineItem(line.id)
              }
              disabled={isLoading}
              className="flex size-11 items-center justify-center rounded-md border border-border bg-card hover:border-primary disabled:opacity-40"
              aria-label={`Decrease quantity for ${line.merchandise.product.title}`}
            >
              <Minus size={12} weight="bold" />
            </button>
            <span className="w-6 text-center">
              {line.quantity}
            </span>
            <button
              onClick={() => updateLineItem(line.id, line.quantity + 1)}
              disabled={isLoading}
              className="flex size-11 items-center justify-center rounded-md border border-border bg-card hover:border-primary disabled:opacity-40"
              aria-label={`Increase quantity for ${line.merchandise.product.title}`}
            >
              <Plus size={12} weight="bold" />
            </button>
          </div>

          {/* Price + Remove */}
          <div className="flex items-center gap-3">
            <span className="font-bold text-foreground">
              {formatMoney(line.cost.totalAmount)}
            </span>
            <button
              onClick={() => removeLineItem(line.id)}
              disabled={isLoading}
              className="flex size-11 items-center justify-center text-muted-foreground transition-colors hover:text-destructive disabled:opacity-40"
              aria-label={`Remove ${line.merchandise.product.title} from bag`}
            >
              <Trash size={16} weight="bold" />
            </button>
          </div>
        </div>
      </div>
    </li>
  )
}

export function CartPage() {
  const { cart, isLoading, itemCount } = useCart()
  const signedIn = useCustomerSession().session.status === 'signed-in'
  const lines = cart ? flattenEdges(cart.lines) : []

  useSEO({ title: 'Your Bag' })

  if (!cart || lines.length === 0) {
    return (
      <PageShell title="Your Bag" breadcrumb={[{ label: 'Your Bag' }]} lead="Your bag is empty." width="narrow">
        <Link to="/collections" className={primaryButtonClass}>
          Browse the collections
        </Link>
      </PageShell>
    )
  }

  const checkoutClass = cn(primaryButtonClass, 'w-full')

  return (
    <PageShell
      title={
        <>
          Your Bag
          <span className="ml-3 font-body text-base text-muted-foreground">
            ({itemCount} {itemCount === 1 ? 'item' : 'items'})
          </span>
        </>
      }
      breadcrumb={[{ label: 'Your Bag' }]}
    >
      <div className="grid items-start gap-10 lg:grid-cols-[1fr_400px] lg:gap-16">
        <ul aria-label="Pieces in your bag" className="border-t border-border">
          {lines.map((line) => (
            <CartLineItem key={line.id} line={line} />
          ))}
        </ul>

        <section aria-label="Order summary" className="border border-border bg-card p-6 lg:sticky lg:top-[calc(7rem+var(--dev-banner-h,0px))]">
          <div className="flex items-center justify-between text-lg">
            <span>Subtotal</span>
            <span className="font-bold text-foreground">{formatMoney(cart.cost.subtotalAmount)}</span>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">Taxes and shipping calculated at checkout.</p>

          <TrustBadges variant="full" className="my-6" />

          {isValidCheckoutUrl(cart.checkoutUrl) ? (
            <a
              href={checkoutLink(cart.checkoutUrl, signedIn)}
              onClick={() => trackBeginCheckout(cart.cost.totalAmount.amount, cart.cost.totalAmount.currencyCode)}
              className={cn(checkoutClass, isLoading && 'pointer-events-none opacity-50')}
            >
              Proceed to checkout
            </a>
          ) : (
            <div aria-disabled="true" className={cn(checkoutClass, 'pointer-events-none opacity-50')}>
              Proceed to checkout
            </div>
          )}

          <PaymentIcons className="mt-4" />

          <Link to="/collections" className={cn(textLinkClass, 'mt-4 w-full justify-center')}>
            Continue shopping
          </Link>
        </section>
      </div>
    </PageShell>
  )
}
