// Photo addresses and loading hints for ProductCard.
//
// The card shows each photo in a square frame (object-cover), so Shopify's CDN is asked for a
// square, centre-cropped copy: a tall phone photo then costs a square's bytes, not the whole photo.
// `srcSet` + `sizes` let the browser pick the smallest copy that is still sharp at the card's width.

/** Square widths offered in `srcSet`, in image pixels. */
export const CARD_PHOTO_WIDTHS = [320, 480, 640, 800, 1000] as const

/** Card width per layout: 2 columns at 760px and below, 2 up to 1100px, then 3 (about 400px each). */
export const CARD_PHOTO_SIZES = '(max-width: 760px) 50vw, (max-width: 1100px) 45vw, 400px'

/** How many cards (the first row on desktop) load their photo at once, ahead of the rest. */
export const EAGER_CARD_COUNT = 3

/** A square, centre-cropped copy of a Shopify CDN photo, `width` pixels wide. */
export function cardPhotoUrl(url: string, width: number): string {
  const sep = url.includes('?') ? '&' : '?'
  return `${url}${sep}width=${width}&height=${width}&crop=center`
}

export function cardPhotoSrcSet(url: string): string {
  return CARD_PHOTO_WIDTHS.map((w) => `${cardPhotoUrl(url, w)} ${w}w`).join(', ')
}

/**
 * Stagger delay for a card's reveal, by its place in the row (0-2), not in the whole list.
 * The 27th card used to wait 27 × 0.12s ≈ 3s after scrolling into view.
 */
export function cardRevealDelay(index: number): number {
  return (index % 3) * 0.12
}

/** True on devices with a mouse that can hover, where the card's second photo can show. */
export function canHover(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(hover: hover) and (pointer: fine)').matches
    : false
}
