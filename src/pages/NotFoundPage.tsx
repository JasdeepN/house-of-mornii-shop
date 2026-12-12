import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useSEO } from '@/hooks/useSEO'

/**
 * Branded 404 for any path the router does not know. The Worker serves
 * index.html for every unknown path (single-page-application fallback), so
 * this page is what visitors see for dead links. It is marked noindex so
 * search engines do not index the soft-404.
 */
export function NotFoundPage() {
  useSEO({ title: 'Page not found' })

  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex'
    document.head.appendChild(meta)
    return () => meta.remove()
  }, [])

  return (
    <div className="min-h-screen pt-32 pb-16 flex items-center justify-center">
      <div className="container mx-auto px-6 max-w-xl text-center">
        <p className="text-xs tracking-[0.3em] uppercase text-accent mb-4">404</p>
        <h1 className="text-3xl md:text-4xl tracking-[0.15em] mb-4">Page not found</h1>
        <p className="text-muted-foreground mb-10">
          The page you were looking for has moved or no longer exists.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-4">
          <Link
            to="/shop"
            className="px-6 py-3 text-xs tracking-[0.2em] uppercase bg-accent text-accent-foreground hover:bg-accent/90 transition-colors"
          >
            Browse the shop
          </Link>
          <Link
            to="/"
            className="px-6 py-3 text-xs tracking-[0.2em] uppercase border border-accent/60 hover:bg-accent/10 transition-colors"
          >
            Return home
          </Link>
        </div>
      </div>
    </div>
  )
}
