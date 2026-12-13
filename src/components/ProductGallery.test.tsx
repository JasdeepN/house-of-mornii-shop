import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ProductGallery } from './ProductGallery'
import type { ShopifyImage } from '@/lib/shopify'

const photo = (name: string): ShopifyImage => ({ url: `https://cdn.test/${name}.jpg?v=1`, altText: name, width: 10, height: 10 })
const photos = [photo('front'), photo('gold'), photo('silver')]
const mainSrc = () => screen.getAllByRole('img')[0].getAttribute('src')

describe('ProductGallery', () => {
  it('opens on the chosen Variant photo', () => {
    render(<ProductGallery images={photos} title="Ring" activeImageUrl={photos[1].url} />)
    expect(mainSrc()).toContain('gold.jpg')
  })

  it('moves to the photo of a newly chosen Variant, and thumbnails still pick any photo', async () => {
    const { rerender } = render(<ProductGallery images={photos} title="Ring" activeImageUrl={photos[1].url} />)
    rerender(<ProductGallery images={photos} title="Ring" activeImageUrl={photos[2].url} />)
    expect(mainSrc()).toContain('silver.jpg')

    await userEvent.click(screen.getByRole('button', { name: 'Show image 1' }))
    expect(mainSrc()).toContain('front.jpg')
  })

  it('stays put when the chosen Variant has no photo', () => {
    const { rerender } = render(<ProductGallery images={photos} title="Ring" activeImageUrl={photos[2].url} />)
    rerender(<ProductGallery images={photos} title="Ring" activeImageUrl={null} />)
    expect(mainSrc()).toContain('silver.jpg')
  })
})
