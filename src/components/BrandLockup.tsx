import { cn } from '@/lib/utils'

interface BrandLockupProps {
  /** Scale the lockup: 'sm' for navbar, 'lg' for hero */
  size?: 'sm' | 'lg' | 'xl'
  className?: string
  /** Render as the page heading (the home page hero) instead of a plain div. */
  as?: 'div' | 'h1'
}

export function BrandLockup({ size = 'sm', className, as: Tag = 'div' }: BrandLockupProps) {
  return (
    <Tag
      className={cn('flex flex-col items-center leading-none select-none', className)}
      // fontFamily: inherit keeps the global h1 (Cinzel) rule from restyling the lockup.
      style={{ WebkitFontSmoothing: 'antialiased', MozOsxFontSmoothing: 'grayscale', fontFamily: 'inherit' }}
    >
      <span
        className={cn(
          'font-bold uppercase tracking-[0.28em]',
          size === 'xl' ? 'text-sm' : size === 'lg' ? 'text-sm' : 'text-xs',
          'brand-title'
        )}
      >
        House of
      </span>
      {/* Flex ignores this space visually; it keeps the heading text "House of Mornii". */}
      {' '}
      <span
        className={cn(
          'font-script',
          size === 'xl' ? 'text-7xl lg:text-8xl' : size === 'lg' ? 'text-6xl lg:text-7xl' : 'text-3xl lg:text-4xl',
          'brand-name'
        )}
      >
        Mornii
      </span>
    </Tag>
  )
}
