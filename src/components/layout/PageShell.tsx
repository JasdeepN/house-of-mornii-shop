/**
 * The shop's page frame, from the chosen v1 "Cream window" design (Dec 16).
 *
 * Every page in src/pages renders inside <PageShell>, so a new page gets the same width,
 * side margins, breadcrumb, heading and bottom space without choosing any of them.
 * src/pages/pages-use-page-shell.test.ts checks this; read docs/05-styling-system.md first.
 */
import type { ReactNode } from 'react'
import { PageBreadcrumb, type BreadcrumbItem } from '@/components/PageBreadcrumb'
import { cn } from '@/lib/utils'
import { pageTitleClass } from './styles'

/** The page width and side margins: 1280px at most, 24px on phones, 64px from md up. */
export function Container({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('mx-auto w-full max-w-[1280px] px-6 lg:px-16', className)}>{children}</div>
}

/** A small label above a heading. Teal text, never gold: gold text fails contrast on the page. */
export function Eyebrow({ children, className, onTeal = false }: { children: ReactNode; className?: string; onTeal?: boolean }) {
  return (
    <p data-eyebrow="" className={cn('text-xs tracking-[0.2em] uppercase', onTeal ? 'text-gold-on-teal' : 'text-primary', className)}>{children}</p>
  )
}

/** Marks words or a section that is for show only, until the store has the data behind it. */
export function SampleTag({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border border-border bg-card px-2.5 py-0.5 text-xs font-normal tracking-normal normal-case text-muted-foreground',
        className,
      )}
    >
      Sample
    </span>
  )
}

/** A section heading inside a page: an optional eyebrow, the h2 and an optional lead. */
export function SectionHeading({
  id,
  eyebrow,
  title,
  lead,
  className,
}: {
  id?: string
  eyebrow?: ReactNode
  title: ReactNode
  lead?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('mb-6', className)}>
      {eyebrow && <Eyebrow className="mb-3">{eyebrow}</Eyebrow>}
      <h2 id={id} className="font-heading text-3xl leading-tight lg:text-4xl">
        {title}
      </h2>
      {lead && <p className="mt-3 max-w-[60ch] leading-relaxed text-muted-foreground">{lead}</p>}
    </div>
  )
}

interface PageShellProps {
  title: ReactNode
  /** Leave out for top-level pages; Home is added in front. */
  breadcrumb?: BreadcrumbItem[]
  eyebrow?: ReactNode
  lead?: ReactNode
  /** Buttons or links beside the title on wide screens, under it on phones. */
  actions?: ReactNode
  /** `narrow` keeps text pages (policies, account forms) at a readable line length. */
  width?: 'wide' | 'narrow'
  /** Hide the title visually when the content shows its own (it stays for screen readers). */
  hideTitle?: boolean
  children?: ReactNode
  className?: string
}

/** The frame for a page: breadcrumb, heading block and content, at the shop's width. */
export function PageShell({
  title,
  breadcrumb,
  eyebrow,
  lead,
  actions,
  width = 'wide',
  hideTitle = false,
  children,
  className,
}: PageShellProps) {
  const narrow = width === 'narrow'
  return (
    <div data-page-shell="" className={cn('pt-6 pb-24 md:pt-8', className)}>
      <Container>
        {breadcrumb && breadcrumb.length > 0 && (
          <PageBreadcrumb items={[{ label: 'Home', to: '/' }, ...breadcrumb]} className="mb-4" />
        )}
        <header className={cn(hideTitle ? 'sr-only' : 'mb-10 md:mb-12', narrow && 'max-w-3xl')}>
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
            <div className="min-w-0">
              {eyebrow && <Eyebrow className="mb-3">{eyebrow}</Eyebrow>}
              <h1 className={pageTitleClass}>{title}</h1>
              {lead && <div className="mt-4 max-w-[60ch] text-lg leading-relaxed text-muted-foreground">{lead}</div>}
            </div>
            {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
          </div>
        </header>
        <div className={cn(narrow && 'max-w-3xl')}>{children}</div>
      </Container>
    </div>
  )
}
