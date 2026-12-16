import { Link } from 'react-router-dom'
import { useCustomerProfile, useOrders } from '@/lib/customer'
import { PageShell } from '@/components/layout/PageShell'
import { textLinkClass } from '@/components/layout/styles'
import { Package, AddressBook, UserCircle } from '@phosphor-icons/react'
import { AccountGate } from './account/AccountGate'
import { formatDate, formatMoney, gidTail, humanStatus } from './account/format'

export function AccountPage() {
  return (
    <AccountGate signedOutMessage="Please sign in to access your account details.">
      <AccountOverview />
    </AccountGate>
  )
}

function AccountOverview() {
  const { data: profile } = useCustomerProfile()
  const { data: ordersData } = useOrders()

  const firstName = profile?.firstName ?? 'Valued'
  const recentOrders = (ordersData?.pages[0]?.orders ?? []).slice(0, 3)

  const card = 'flex h-full flex-col border border-border bg-card p-6 no-underline transition-colors hover:border-primary'

  return (
    <PageShell
      title={`Hello, ${firstName}`}
      breadcrumb={[{ label: 'Account' }]}
      lead="Manage your account settings and view your order history."
    >
      <ul className="mb-12 grid grid-cols-1 gap-6 md:grid-cols-3">
        <li>
          <Link to="/account/orders" className={card}>
            <Package size={28} className="mb-4 text-primary" aria-hidden="true" />
            <h2 className="font-heading text-2xl">My orders</h2>
            <p className="mt-1 text-sm text-muted-foreground">Track and view your order history</p>
          </Link>
        </li>
        <li>
          <Link to="/account/addresses" className={card}>
            <AddressBook size={28} className="mb-4 text-primary" aria-hidden="true" />
            <h2 className="font-heading text-2xl">Addresses</h2>
            <p className="mt-1 text-sm text-muted-foreground">Manage your shipping addresses</p>
          </Link>
        </li>
        <li>
          <Link to="/account/details" className={card}>
            <UserCircle size={28} className="mb-4 text-primary" aria-hidden="true" />
            <h2 className="font-heading text-2xl">Account details</h2>
            <p className="mt-1 text-sm text-muted-foreground">Update your personal information</p>
          </Link>
        </li>
      </ul>

      {recentOrders.length > 0 && (
        <section aria-labelledby="account-recent">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
            <h2 id="account-recent" className="font-heading text-3xl">
              Recent orders
            </h2>
            <Link to="/account/orders" className={textLinkClass}>
              View all orders
            </Link>
          </div>
          <ul className="divide-y divide-border border-y border-border">
            {recentOrders.map((order) => (
              <li key={order.id}>
                <Link
                  to={`/account/orders/${gidTail(order.id)}`}
                  className="flex items-center justify-between gap-4 py-4 no-underline hover:bg-card"
                >
                  <div>
                    <p className="font-bold">{order.name}</p>
                    <p className="text-sm text-muted-foreground">{formatDate(order.processedAt)}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold">{formatMoney(order.totalPrice)}</p>
                    <p className="text-sm text-muted-foreground capitalize">{humanStatus(order.financialStatus)}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </PageShell>
  )
}
