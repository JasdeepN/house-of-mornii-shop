import { useOrders } from '@/lib/customer'
import { PageShell } from '@/components/layout/PageShell'
import { primaryButtonClass, secondaryButtonClass } from '@/components/layout/styles'
import { Link } from 'react-router-dom'
import { AccountGate } from './account/AccountGate'
import { formatDate, formatMoney, gidTail, humanStatus } from './account/format'

export function OrdersPage() {
  return (
    <AccountGate signedOutMessage="Please sign in to view your orders.">
      <OrdersList />
    </AccountGate>
  )
}

function OrdersList() {
  const { data, hasNextPage, isFetchingNextPage, fetchNextPage } = useOrders()
  // The API returns Orders newest first; pages are appended in order.
  const orders = data?.pages.flatMap((p) => p.orders) ?? []

  return (
    <PageShell title="Order history" breadcrumb={[{ label: 'Account', to: '/account' }, { label: 'Orders' }]}>
      {orders.length === 0 ? (
        <div className="border border-border bg-card p-10 text-center">
          <p className="mb-6 text-muted-foreground">You haven't placed any orders yet.</p>
          <Link to="/shop" className={primaryButtonClass}>
            Start shopping
          </Link>
        </div>
      ) : (
        <>
          <ul className="divide-y divide-border border-y border-border">
            {orders.map((order) => (
              <li key={order.id}>
                <Link
                  to={`/account/orders/${gidTail(order.id)}`}
                  className="flex flex-col justify-between gap-4 py-6 no-underline hover:bg-card md:flex-row md:items-center"
                >
                  <div>
                    <div className="mb-1 flex items-center gap-3">
                      <h2 className="font-heading text-2xl">{order.name}</h2>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs capitalize ${
                          order.financialStatus === 'PAID'
                            ? 'bg-primary text-primary-foreground'
                            : 'border border-border bg-card text-foreground'
                        }`}
                      >
                        {humanStatus(order.financialStatus)}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground">Placed on {formatDate(order.processedAt)}</p>
                  </div>
                  <div className="flex items-center gap-6 md:text-right">
                    <p className="text-xl font-bold">{formatMoney(order.totalPrice)}</p>
                    <span className="text-sm text-primary underline underline-offset-4">View details</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          {hasNextPage && (
            <div className="pt-8 text-center">
              <button type="button" onClick={() => fetchNextPage()} disabled={isFetchingNextPage} className={secondaryButtonClass}>
                {isFetchingNextPage ? 'Loading...' : 'Load more'}
              </button>
            </div>
          )}
        </>
      )}
    </PageShell>
  )
}
