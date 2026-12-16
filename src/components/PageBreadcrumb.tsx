import { Link } from 'react-router-dom'
import { absoluteSiteUrl } from '@/lib/siteConfig'
import { JsonLd, breadcrumbSchema } from '@/components/JsonLd'
import { cn } from '@/lib/utils'

export interface BreadcrumbItem {
  label: string
  to?: string
}

interface PageBreadcrumbProps {
  /** In sentence case, as shown: "Home", "Shop", the page or Product title. */
  items: BreadcrumbItem[]
  className?: string
  centered?: boolean
}

/** "Home / Shop / Aria Pendant": links for the levels above, plain text for this page (its `to` only goes in the structured data). */
export function PageBreadcrumb({ items, className, centered = false }: PageBreadcrumbProps) {
  const breadcrumbData = breadcrumbSchema(
    items
      .map((item) => ({ name: item.label, url: item.to ? absoluteSiteUrl(item.to) : '' }))
      .filter((item) => item.url !== ''),
  )

  return (
    <>
      <nav aria-label="breadcrumb" className={cn('text-sm text-muted-foreground', className)}>
        <ol className={cn('flex flex-wrap items-center gap-x-2', centered && 'justify-center')}>
          {items.map((item, i) => {
            const isLast = i === items.length - 1
            return (
              <li key={`${i}-${item.label}`} className="flex min-w-0 items-center gap-2">
                {i > 0 && <span aria-hidden="true">/</span>}
                {isLast ? (
                  <span aria-current="page" className="text-foreground [overflow-wrap:anywhere]">
                    {item.label}
                  </span>
                ) : item.to ? (
                  <Link to={item.to} className="-mx-1 inline-flex min-h-11 min-w-11 items-center px-1 underline-offset-4 hover:text-foreground hover:underline">
                    {item.label}
                  </Link>
                ) : (
                  <span>{item.label}</span>
                )}
              </li>
            )
          })}
        </ol>
      </nav>
      <JsonLd data={breadcrumbData} />
    </>
  )
}
