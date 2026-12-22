import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { screen } from '@testing-library/react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { renderWithRouter, userEvent } from '@/test/utils'
import { ProductCard } from './ProductCard'
import { fixtureProductWithPrices, listingOf } from '@/test/fixtures/catalog-fixtures'

const addToCart = vi.fn()
const openCart = vi.fn()
const trackAddToCart = vi.fn()

vi.mock('@/lib/analytics', async () => {
  const actual = await vi.importActual<typeof import('@/lib/analytics')>('@/lib/analytics')
  return { ...actual, trackAddToCart: (...args: unknown[]) => trackAddToCart(...args) }
})

vi.mock('@/context/CartContext', () => ({
  useCart: () => ({ addToCart, openCart }),
}))

vi.mock('./QuickAddDialog', () => ({
  QuickAddDialog: ({ open }: { open: boolean }) => (open ? <div role="dialog">Choose an option</div> : null),
}))

describe('ProductCard', () => {
  beforeEach(() => {
    addToCart.mockReset().mockResolvedValue(true)
    openCart.mockReset()
    trackAddToCart.mockReset()
  })

  it('shows "From" the lowest price for a range, with no fake compare-at (#25)', () => {
    const product = fixtureProductWithPrices('aria-pendant', { min: '989.87', max: '9889.00' })
    renderWithRouter(<ProductCard product={product} />)

    expect(screen.getByText(/From .*989\.87/)).toBeInTheDocument()
    expect(screen.queryByText(/9,889\.00/)).not.toBeInTheDocument()
  })

  it('strikes through a real compare-at price', () => {
    const product = fixtureProductWithPrices('aria-pendant', { min: '80.00', compareAt: '100.00' })
    renderWithRouter(<ProductCard product={product} />)

    const struck = screen.getByText(/\$100\.00/)
    expect(struck).toHaveClass('line-through')
    expect(screen.getByText(/\$80\.00/)).toBeInTheDocument()
  })

  it('shows a plain price for a single price', () => {
    const product = fixtureProductWithPrices('aria-pendant', { min: '89.00' })
    renderWithRouter(<ProductCard product={product} />)

    expect(screen.getByText(/\$89\.00/)).toBeInTheDocument()
    expect(screen.queryByText(/From/)).not.toBeInTheDocument()
    expect(document.querySelector('.line-through')).toBeNull()
  })

  it('shows Price on request and turns off quick add when the store has no price', () => {
    const product = fixtureProductWithPrices('aria-pendant', { min: '0.00' })
    renderWithRouter(<ProductCard product={product} />)

    expect(screen.getByText('Price on request')).toBeInTheDocument()
    expect(screen.queryByText(/\$0\.00/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: `${product.title}, price on request` })).toBeDisabled()
  })

  it('shows the percentage off as a badge on a sale', () => {
    const product = fixtureProductWithPrices('aria-pendant', { min: '80.00', compareAt: '100.00' })
    renderWithRouter(<ProductCard product={product} />)

    expect(screen.getByText(/20%/)).toBeInTheDocument()
  })

  it('links to the Product and remembers the list it came from', async () => {
    const [product] = listingOf([{ id: 'a', type: 'Necklace', available: true }])
    function ProductRoute() {
      const { pathname, state } = useLocation()
      return <p data-testid="product-route">{`${pathname} from ${(state as { from?: string } | null)?.from}`}</p>
    }
    renderWithRouter(
      <Routes>
        <Route path="/shop" element={<ProductCard product={product} />} />
        <Route path="/products/:handle" element={<ProductRoute />} />
      </Routes>,
      { initialEntries: ['/shop?type=Necklace'] },
    )

    await userEvent.click(screen.getByTestId('product-card'))

    expect(screen.getByTestId('product-route')).toHaveTextContent('/products/a from /shop?type=Necklace')
  })

  it('marks a sold-out Product and disables the + button', () => {
    const [product] = listingOf([{ id: 'a', type: '', available: false }])
    renderWithRouter(<ProductCard product={product} />)

    expect(screen.getByText('Sold out')).toBeInTheDocument()
    expect(screen.getByText('Jewellery')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: `${product.title} is sold out` })).toBeDisabled()
  })

  it('adds the only Variant to the Cart and opens it', async () => {
    const [product] = listingOf([{ id: 'a', type: '', available: true }])
    renderWithRouter(<ProductCard product={product} />)

    await userEvent.click(screen.getByRole('button', { name: `Quick add ${product.title}` }))

    expect(addToCart).toHaveBeenCalledWith('a-v1')
    expect(openCart).toHaveBeenCalled()
    expect(trackAddToCart).toHaveBeenCalledTimes(1)
  })

  it('does not track or open the Cart when the quick add fails', async () => {
    addToCart.mockResolvedValue(false)
    const [product] = listingOf([{ id: 'a', type: '', available: true }])
    renderWithRouter(<ProductCard product={product} />)

    await userEvent.click(screen.getByRole('button', { name: `Quick add ${product.title}` }))

    expect(addToCart).toHaveBeenCalledWith('a-v1')
    expect(trackAddToCart).not.toHaveBeenCalled()
    expect(openCart).not.toHaveBeenCalled()
  })

  it('opens the picker when the Product has several Variants', async () => {
    const [product] = listingOf([{ id: 'a', type: '', available: true, variants: 2 }])
    renderWithRouter(<ProductCard product={product} />)

    await userEvent.click(screen.getByRole('button', { name: `Quick add ${product.title}` }))

    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(addToCart).not.toHaveBeenCalled()
  })

  describe('photos', () => {
    const photo = (name: string) => ({
      url: `https://cdn.shopify.com/s/files/1/${name}.jpg?v=1`,
      altText: null,
      width: 3000,
      height: 4000,
    })
    const twoPhotos = () => ({
      ...fixtureProductWithPrices('aria-pendant', { min: '89.00' }),
      images: [photo('front'), photo('worn')],
    })
    const photos = () => Array.from(document.querySelectorAll<HTMLImageElement>('img[data-photo]'))
    const realMatchMedia = window.matchMedia

    afterEach(() => {
      window.matchMedia = realMatchMedia
    })

    function hoverDevice(hover: boolean) {
      window.matchMedia = ((query: string) => ({
        ...realMatchMedia(query),
        matches: hover && query.includes('hover: hover'),
      })) as typeof window.matchMedia
    }

    it('asks for square, sized copies the browser can choose from', () => {
      renderWithRouter(<ProductCard product={twoPhotos()} index={5} />)
      const [front] = photos()
      expect(front.getAttribute('src')).toContain('width=640&height=640&crop=center')
      expect(front.getAttribute('srcset')).toContain('320w')
      expect(front.getAttribute('sizes')).toBeTruthy()
      expect(front.getAttribute('loading')).toBe('lazy')
    })

    it('loads the first row at once', () => {
      renderWithRouter(<ProductCard product={twoPhotos()} index={0} />)
      expect(photos()[0].getAttribute('loading')).toBe('eager')
    })

    it('skips the hover photo on a device that cannot hover', () => {
      hoverDevice(false)
      renderWithRouter(<ProductCard product={twoPhotos()} />)
      expect(photos()).toHaveLength(1)
    })

    it('keeps the hover photo, loaded lazily, where a mouse can hover', () => {
      hoverDevice(true)
      renderWithRouter(<ProductCard product={twoPhotos()} />)
      const all = photos()
      expect(all).toHaveLength(2)
      expect(all[1].getAttribute('loading')).toBe('lazy')
    })
  })
})
