import { useParams, Link } from 'react-router-dom'
import { useOrder } from '@/lib/customer'
import { PageShell } from '@/components/layout/PageShell'
import { secondaryButtonClass } from '@/components/layout/styles'
import { AccountGate, LoadingState } from './account/AccountGate'
import { formatDate, formatMoney, humanStatus } from './account/format'

export function OrderDetailPage() {
  return (
    <AccountGate signedOutMessage="Please sign in to view order details.">
      <OrderDetail />
    </AccountGate>
  )
}

function OrderDetail() {
  const { orderId } = useParams<{ orderId: string }>()
  const { data: order, isLoading } = useOrder(`gid://shopify/Order/${orderId}`)

  if (isLoading) return <LoadingState />

  if (!order) {
    return (
      <PageShell
        title="Order not found"
        breadcrumb={[{ label: 'Account', to: '/account' }, { label: 'Orders', to: '/account/orders' }, { label: 'Order' }]}
        lead="We couldn't find the order you're looking for."
        width="narrow"
      >
        <Link to="/account/orders" className={secondaryButtonClass}>
          Back to orders
        </Link>
      </PageShell>
    )
  }

  const shipping = order.shippingAddress
  const panel = 'border border-border bg-card p-6'
  const panelHeading = 'mb-4 font-heading text-2xl'

  return (
    <PageShell
      title={`Order ${order.name}`}
      breadcrumb={[{ label: 'Account', to: '/account' }, { label: 'Orders', to: '/account/orders' }, { label: `Order ${order.name}` }]}
    >
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <section aria-labelledby="order-items" className={`${panel} lg:col-span-2`}>
          <h2 id="order-items" className={panelHeading}>
            Items ordered
          </h2>
          <ul className="divide-y divide-border">
            {order.lineItems.map((item) => (
              <li key={item.id} className="flex gap-4 py-4 first:pt-0 last:pb-0">
                {item.image && (
                  <img src={item.image.url} alt={item.image.altText ?? item.title} className="size-16 bg-muted object-contain" />
                )}
                <div className="flex-1">
                  <p className="font-bold">{item.title}</p>
                  {item.variantTitle && <p className="text-sm text-muted-foreground">{item.variantTitle}</p>}
                  <p className="text-sm text-muted-foreground">Quantity: {item.quantity}</p>
                </div>
                {item.totalPrice && <p className="font-bold">{formatMoney(item.totalPrice)}</p>}
              </li>
            ))}
          </ul>
        </section>

        <div className="space-y-6">
          <section aria-labelledby="order-summary" className={panel}>
            <h2 id="order-summary" className={panelHeading}>
              Order summary
            </h2>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Date</dt>
                <dd>{formatDate(order.processedAt)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Status</dt>
                <dd className="capitalize">{humanStatus(order.financialStatus)}</dd>
              </div>
              {order.fulfillmentStatus && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Fulfillment</dt>
                  <dd className="capitalize">{humanStatus(order.fulfillmentStatus)}</dd>
                </div>
              )}
              {order.subtotal && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Subtotal</dt>
                  <dd>{formatMoney(order.subtotal)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Shipping</dt>
                <dd>{formatMoney(order.totalShipping)}</dd>
              </div>
              {order.totalTax && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Tax</dt>
                  <dd>{formatMoney(order.totalTax)}</dd>
                </div>
              )}
              <div className="flex justify-between border-t border-border pt-3 font-bold">
                <dt>Total</dt>
                <dd>{formatMoney(order.totalPrice)}</dd>
              </div>
            </dl>
          </section>

          {shipping && (
            <section aria-labelledby="order-shipping" className={panel}>
              <h2 id="order-shipping" className={panelHeading}>
                Shipping address
              </h2>
              <div className="space-y-1 text-sm text-muted-foreground">
                {shipping.formatted.map((line, i) => (
                  <p key={i}>{line}</p>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </PageShell>
  )
}
