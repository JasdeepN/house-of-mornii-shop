import { Link } from 'react-router-dom'
import { Trash, Plus, Minus, ShoppingBag } from '@phosphor-icons/react'
import { useCart } from '@/context/CartContext'
import { formatMoney, flattenEdges } from '@/lib/shopify'
import type { ShopifyCartLine } from '@/lib/shopify'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from '@/components/ui/sheet'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useCallback, useRef, useEffect } from 'react'
import { checkoutLink, isValidCheckoutUrl } from '@/lib/cart'
import { useCustomerSession } from '@/lib/customer'

function FlyoutLineItem({
  line,
  onClose,
}: {
  line: ShopifyCartLine
  onClose: () => void
}) {
  const { updateLineItem, removeLineItem, isLoading } = useCart()
  const variant = line.merchandise
  const image = variant.image

  // Debounced quantity update to prevent rapid state updates
  const updateQuantity = useCallback((newQuantity: number) => {
    if (newQuantity <= 0) {
      removeLineItem(line.id)
    } else if (newQuantity === 1) {
      updateLineItem(line.id, 1)
    } else {
      updateLineItem(line.id, newQuantity)
    }
  }, [line.id, updateLineItem, removeLineItem])

  // Debounce handler for rapid clicks
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingQuantityRef = useRef(line.quantity)

  useEffect(() => {
    pendingQuantityRef.current = line.quantity
  }, [line.quantity])

  const handleQuantityChange = useCallback((delta: number) => {
    pendingQuantityRef.current = Math.max(0, pendingQuantityRef.current + delta)

    if (debounceRef.current) {
      clearTimeout(debounceRef.current)
    }

    debounceRef.current = setTimeout(() => {
      const nextQuantity = pendingQuantityRef.current
      debounceRef.current = null
      updateQuantity(nextQuantity)
    }, 300) // 300ms debounce delay
  }, [updateQuantity])

  // Cleanup debounce on unmount
  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current)
      }
    }
  }, [])

  return (
    <div
      data-testid="cart-item"
      className="flex gap-3 py-4 border-b"
      role="listitem"
      aria-label={`${variant.product.title}, quantity ${line.quantity}`}
    >
      {/* Thumbnail */}
      <div className="w-16 h-16 flex-shrink-0 rounded-sm overflow-hidden">
        {image ? (
          <img
            src={`${image.url}&width=128`}
            alt={image.altText || variant.title}
            className="w-full h-full object-cover"
          />
        ) : (
          <div
            className="w-full h-full flex items-center justify-center bg-secondary"
          >
            <ShoppingBag size={16} className="text-muted-foreground" />
          </div>
        )}
      </div>

      {/* Details */}
      <div className="flex-1 flex flex-col justify-between min-w-0">
        <div>
          <Link
            to={`/products/${variant.product.handle}`}
            onClick={onClose}
            className="max-[768px]:py-3.5 text-xs tracking-widest hover:text-accent transition-colors line-clamp-1"
            aria-label={`View details for ${variant.product.title}`}
          >
            {variant.product.title}
          </Link>
          {variant.title !== 'Default Title' && (
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {variant.title}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-2 mt-1.5">
          {/* Quantity */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => handleQuantityChange(-1)}
              disabled={isLoading}
              className="size-6 max-[768px]:size-11 flex items-center justify-center rounded-sm border border-foreground/20 hover:border-accent transition-colors disabled:opacity-40"
              aria-label={`Decrease quantity for ${variant.product.title}`}
            >
              <Minus size={10} weight="bold" />
            </button>
            <span 
              className="text-xs tracking-widest w-5 text-center" 
              role="status"
              aria-live="polite"
            >
              {line.quantity}
            </span>
            <button
              onClick={() => handleQuantityChange(1)}
              disabled={isLoading}
              className="size-6 max-[768px]:size-11 flex items-center justify-center rounded-sm border border-foreground/20 hover:border-accent transition-colors disabled:opacity-40"
              aria-label={`Increase quantity for ${variant.product.title}`}
            >
              <Plus size={10} weight="bold" />
            </button>
          </div>

          {/* Price + Remove */}
          <div className="flex items-center gap-1">
            <span
              className="text-xs tracking-wider text-foreground"
            >
              {formatMoney(line.cost.totalAmount)}
            </span>
            <button
              onClick={() => removeLineItem(line.id)}
              disabled={isLoading}
              className="flex size-6 max-[768px]:size-11 items-center justify-center text-muted-foreground hover:text-destructive transition-colors disabled:opacity-40"
              aria-label={`Remove ${variant.product.title} from bag`}
            >
              <Trash size={14} weight="bold" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export function CartFlyout() {
  const { cart, isLoading, itemCount, isCartOpen, setCartOpen } = useCart()
  const signedIn = useCustomerSession().session.status === 'signed-in'
  const lines = cart ? flattenEdges(cart.lines) : []
  const isEmpty = !cart || lines.length === 0
  const canCheckout = cart ? isValidCheckoutUrl(cart.checkoutUrl) : false

  return (
    <Sheet open={isCartOpen} onOpenChange={setCartOpen}>
      <SheetContent
        data-testid="cart-flyout"
        data-text="clear"
        side="right"
        // Slides in over 300ms (the sheet's default 500ms left it part-way off the screen for half a second).
        className="flex flex-col w-full sm:max-w-[420px] p-0 bg-background border-l border-border data-[state=open]:duration-300"
        onOpenAutoFocus={(e) => {
          // Open on the dialog, not on the first control (Decrease quantity)
          e.preventDefault()
          ;(e.currentTarget as HTMLElement).focus()
        }}
      >
        {/* Header */}
        <SheetHeader className="px-6 pt-6 pb-4 border-b">
          <SheetTitle className="text-lg tracking-[0.15em] flex items-center gap-3">
            Your Bag
            {itemCount > 0 && (
              <span
                className="text-[11px] tracking-widest font-normal text-foreground"
              >
                ({itemCount} {itemCount === 1 ? 'item' : 'items'})
              </span>
            )}
          </SheetTitle>
          <SheetDescription className="sr-only">
            Shopping bag contents
          </SheetDescription>
        </SheetHeader>

        {isEmpty ? (
          /* Empty state */
          <div className="flex-1 flex flex-col items-center justify-center gap-4 px-6" role="status">
            <ShoppingBag size={40} weight="thin" className="text-muted-foreground" />
            <p className="text-muted-foreground text-sm tracking-widest">
              Your bag is empty.
            </p>
            <Link
              to="/collections"
              onClick={() => setCartOpen(false)}
              className="inline-flex min-h-11 items-center text-xs tracking-[0.2em] uppercase transition-colors hover:text-accent hover:underline underline-offset-4 text-muted-foreground"
            >
              BROWSE COLLECTIONS →
            </Link>
          </div>
        ) : (
          <>
            {/* Line items */}
            {/* Radix lays the scroll area out as a table, which a long name could widen past the panel; keep it a block. */}
            <ScrollArea
              className="flex-1 px-6 [&_[data-radix-scroll-area-viewport]>div]:!block"
              role="list"
              aria-label="Bag items"
            >
              {lines.map((line) => (
                <FlyoutLineItem
                  key={line.id}
                  line={line}
                  onClose={() => setCartOpen(false)}
                />
              ))}
            </ScrollArea>

            {/* Footer */}
            <SheetFooter className="px-6 pt-4 pb-6 border-t flex-col gap-3">
              {/* Subtotal */}
              <div className="flex items-center justify-between w-full">
                <span className="text-sm tracking-widest">SUBTOTAL</span>
                <span
                  className="text-sm tracking-wider font-semibold text-foreground"
                >
                  {formatMoney(cart.cost.subtotalAmount)}
                </span>
              </div>

              <p className="text-[11px] text-muted-foreground w-full">
                Taxes and shipping calculated at checkout.
              </p>

              {/* Checkout */}
              {canCheckout ? (
                <a
                  data-testid="checkout-button"
                  href={checkoutLink(cart.checkoutUrl, signedIn)}
                  className={`block w-full min-h-11 text-center py-3.5 rounded-sm tracking-[0.2em] text-sm font-semibold transition-all duration-300 ${
                    isLoading ? 'opacity-50 pointer-events-none' : 'hover:opacity-90'
                  } bg-primary text-primary-foreground hover:bg-primary-hover`}
                >
                  PROCEED TO CHECKOUT
                </a>
              ) : (
                <div
                  data-testid="checkout-button"
                  aria-disabled="true"
                  className="block w-full min-h-11 text-center py-3.5 rounded-sm tracking-[0.2em] text-sm font-semibold opacity-50 pointer-events-none bg-primary text-primary-foreground hover:bg-primary-hover"
                >
                  PROCEED TO CHECKOUT
                </div>
              )}

              {/* Continue shopping */}
              <button
                onClick={() => setCartOpen(false)}
                className="min-h-11 text-xs tracking-widest text-muted-foreground hover:text-accent transition-colors w-full text-center"
              >
                ← CONTINUE SHOPPING
              </button>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
