import { describe, expect, it } from 'vitest'
import { CARD_PHOTO_WIDTHS, cardPhotoSrcSet, cardPhotoUrl, cardRevealDelay } from './product-card-photo'

const photo = 'https://cdn.shopify.com/s/files/1/0000/files/earrings.jpg?v=1700000000'

describe('cardPhotoUrl', () => {
  it('asks the CDN for a square, centre-cropped copy', () => {
    expect(cardPhotoUrl(photo, 640)).toBe(`${photo}&width=640&height=640&crop=center`)
  })

  it('starts the query when the address has none', () => {
    expect(cardPhotoUrl('https://cdn.shopify.com/a.jpg', 320)).toBe(
      'https://cdn.shopify.com/a.jpg?width=320&height=320&crop=center',
    )
  })
})

describe('cardPhotoSrcSet', () => {
  it('offers every width, smallest first, with its w descriptor', () => {
    const entries = cardPhotoSrcSet(photo).split(', ')
    expect(entries).toHaveLength(CARD_PHOTO_WIDTHS.length)
    expect(entries[0]).toBe(`${cardPhotoUrl(photo, 320)} 320w`)
    expect(entries[entries.length - 1]).toBe(`${cardPhotoUrl(photo, 1000)} 1000w`)
  })
})

describe('cardRevealDelay', () => {
  it('staggers within a row only, so a card far down the list does not wait', () => {
    expect([0, 1, 2, 3, 4, 5, 26].map(cardRevealDelay)).toEqual([0, 0.12, 0.24, 0, 0.12, 0.24, 0.24])
  })
})
