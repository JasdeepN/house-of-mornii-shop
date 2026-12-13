import { Link, useLocation } from 'react-router-dom'
import { ArrowUp } from '@phosphor-icons/react'
import { mockupVersionOf } from './routing'
import { MOCKUP_DESIGNS } from './versions'

const LINKS = [
  { label: 'Collection', to: '/collections' },
  { label: 'Our story', to: '/about' },
  { label: 'Delivery', to: '/policies/shipping' },
  { label: 'Returns', to: '/policies/refund' },
]

function backToTop() {
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
}

function BackToTop() {
  return (
    <button
      type="button"
      onClick={backToTop}
      className="inline-flex min-h-11 items-center gap-1.5 text-gold-on-teal underline underline-offset-4"
    >
      <ArrowUp size={16} aria-hidden="true" />
      Back to top
    </button>
  )
}

function FooterLinks({ className }: { className: string }) {
  return (
    <nav aria-label="Footer" className={className}>
      {LINKS.map((link) => (
        <Link key={link.to} to={link.to} className="inline-flex min-h-11 items-center text-[15px] no-underline hover:underline">
          {link.label}
        </Link>
      ))}
    </nav>
  )
}

/** The footer for a /v1–/v3 page, in that version's layout. Renders nothing elsewhere. */
export function MockupFooter() {
  const version = mockupVersionOf(useLocation().pathname)
  if (!version) return null
  const year = new Date().getFullYear()
  const home = `/${version}`

  if (MOCKUP_DESIGNS[version].footer === 'one-line') {
    return (
      <footer className="bar-teal border-t border-gold-on-teal">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-x-12 gap-y-4 px-6 py-7 md:px-16">
          <Link to={home} aria-label="House of Mornii, home" className="flex items-baseline gap-2 no-underline">
            <span className="text-[11px] font-bold tracking-[0.3em]">HOUSE OF</span>
            <span className="font-script text-[34px] leading-none">Mornii</span>
          </Link>
          <FooterLinks className="flex flex-wrap gap-x-8" />
          <div className="flex flex-wrap items-center gap-x-6 text-sm">
            <span>&copy; {year} House of Mornii</span>
            <BackToTop />
          </div>
        </div>
      </footer>
    )
  }

  return (
    <footer className="bar-teal">
      <div className="mx-auto flex max-w-[1280px] flex-col items-center px-6 pt-12 text-center md:px-16">
        <Link to={home} aria-label="House of Mornii, home" className="flex flex-col items-center gap-2 leading-none no-underline">
          <span className="-mr-[0.3em] text-[11px] font-bold tracking-[0.3em]">HOUSE OF</span>
          <span className="font-script text-[56px] leading-[1.25] text-gold-on-teal">Mornii</span>
        </Link>
        <p className="mt-2.5 mb-5 text-sm">Regal, radiant, modern</p>
        <svg width="140" height="12" viewBox="0 0 140 12" aria-hidden="true" className="text-gold-on-teal">
          <path d="M0 6h60M80 6h60" stroke="currentColor" />
          <path d="M70 1l5 5-5 5-5-5z" fill="none" stroke="currentColor" />
        </svg>
        <FooterLinks className="mt-4 flex flex-wrap justify-center gap-x-10" />
      </div>
      <div className="mx-auto mt-7 flex max-w-[1280px] flex-wrap items-center justify-between gap-4 border-t border-border px-6 py-2 text-sm md:px-16">
        <span>&copy; {year} House of Mornii</span>
        <BackToTop />
      </div>
    </footer>
  )
}
