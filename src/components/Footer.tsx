import { Link } from 'react-router-dom'
import { ArrowUp } from '@phosphor-icons/react'
import { NewsletterSignup } from '@/components/NewsletterSignup'
import { getNewsletterConfig } from '@/lib/siteConfig'

/** The v1 "Cream window" footer: the brand, then a column for each kind of link. */
const COLUMNS = [
  {
    title: 'Shop',
    links: [
      { label: 'All pieces', to: '/shop' },
      { label: 'Collections', to: '/collections' },
    ],
  },
  {
    title: 'House',
    links: [
      { label: 'About', to: '/about' },
      { label: 'Contact', to: '/contact' },
      { label: 'Virtual styling', to: '/contact#styling' },
    ],
  },
  {
    title: 'Policies',
    links: [
      { label: 'Refunds and returns', to: '/policies/refund' },
      { label: 'Shipping', to: '/policies/shipping' },
      { label: 'Privacy', to: '/policies/privacy' },
      { label: 'Terms of service', to: '/policies/terms' },
    ],
  },
]

function backToTop() {
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
}

export function Footer() {
  const newsletter = getNewsletterConfig()
  const year = new Date().getFullYear()

  return (
    <footer className="bar-teal relative z-50">
      <div className="mx-auto grid max-w-[1280px] gap-10 px-6 py-14 sm:grid-cols-3 md:grid-cols-[1.4fr_1fr_1fr_1fr] lg:px-16">
        <div className="sm:col-span-3 md:col-span-1">
          <Link to="/" aria-label="House of Mornii, home" className="inline-flex flex-col gap-1 leading-none no-underline">
            <span className="text-[11px] font-bold tracking-[0.3em]">HOUSE OF</span>
            <span className="font-script text-[48px] leading-[1.2] text-gold-on-teal">Mornii</span>
          </Link>
          <p className="mt-2 text-sm tracking-[0.16em] uppercase">Regal · Radiant · Modern</p>
          <p className="mt-4 max-w-[32ch] leading-relaxed">Curated South Asian jewellery, chosen calmly and worn memorably.</p>
        </div>
        {COLUMNS.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <p className="mb-2 text-xs tracking-[0.2em] text-gold-on-teal uppercase">{column.title}</p>
            <ul>
              {column.links.map((link) => (
                <li key={link.to}>
                  <Link to={link.to} className="inline-flex min-h-11 min-w-11 items-center text-[15px] no-underline hover:underline">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
        {newsletter.enabled && (
          <div className="sm:col-span-3 md:col-span-4">
            <NewsletterSignup />
          </div>
        )}
      </div>
      <div className="mx-auto max-w-[1280px] px-6 lg:px-16">
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border py-2 text-sm">
        <span>&copy; {year} House of Mornii</span>
        <button
          type="button"
          onClick={backToTop}
          className="inline-flex min-h-11 items-center gap-1.5 text-gold-on-teal underline underline-offset-4"
        >
          <ArrowUp size={16} aria-hidden="true" />
          Back to top
        </button>
        </div>
      </div>
    </footer>
  )
}
