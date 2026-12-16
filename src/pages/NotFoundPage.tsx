import { Link } from 'react-router-dom'
import { useSEO } from '@/hooks/useSEO'
import { PageShell } from '@/components/layout/PageShell'
import { primaryButtonClass, secondaryButtonClass } from '@/components/layout/styles'

export function NotFoundPage() {
  useSEO({ title: 'Page not found', description: 'This page could not be found.', noindex: true })

  return (
    <PageShell
      title="Page not found"
      lead="The page you were looking for has moved or does not exist. Browse the shop or head back home."
      width="narrow"
    >
      <div className="flex flex-wrap gap-3">
        <Link to="/shop" className={primaryButtonClass}>
          Shop
        </Link>
        <Link to="/" className={secondaryButtonClass}>
          Home
        </Link>
      </div>
    </PageShell>
  )
}
