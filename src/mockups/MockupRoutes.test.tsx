import { describe, it, expect, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { Routes, Route } from 'react-router-dom'
import { renderWithRouter } from '@/test/utils'
import { fixtureProductSummaries, fixtureProduct } from '@/test/fixtures/catalog-fixtures'
import { MockupRoutes } from './MockupRoutes'
import { MockupFooter } from './MockupFooter'

const summaries = fixtureProductSummaries()
const handle = summaries[0].handle

vi.mock('@/hooks/useSEO', () => ({ useSEO: vi.fn() }))

vi.mock('@/context/CartContext', () => ({
  useCart: () => ({ addToCart: vi.fn().mockResolvedValue(true), openCart: vi.fn() }),
}))

vi.mock('@/lib/shopify', async () => {
  const actual = await vi.importActual<typeof import('@/lib/shopify')>('@/lib/shopify')
  return {
    ...actual,
    useShopBrand: () => ({ logo: null, squareLogo: null, coverImage: null }),
    useProductListing: () => ({
      products: summaries,
      collection: null,
      notFound: false,
      isLoading: false,
      error: null,
      hasMore: false,
      isLoadingMore: false,
      loadMore: vi.fn(),
    }),
    useProduct: (h: string) => ({ data: h === handle ? fixtureProduct(handle) : null, isLoading: false, error: null }),
  }
})

function renderAt(path: string) {
  return renderWithRouter(
    <>
      <Routes>
        {['v1', 'v2', 'v3'].map((v) => (
          <Route key={v} path={`/${v}/*`} element={<MockupRoutes />} />
        ))}
        <Route path="/shop" element={<h1>Live shop</h1>} />
      </Routes>
      <MockupFooter />
    </>,
    { initialEntries: [path] },
  )
}

describe('design mockups', () => {
  it('shows the version home page with Product cards that stay inside the version', () => {
    renderAt('/v1')
    expect(screen.getByRole('heading', { level: 1, name: 'Regal. Radiant. Modern.' })).toBeInTheDocument()
    const cards = screen.getAllByTestId('product-card')
    expect(cards.length).toBeGreaterThan(0)
    expect(cards[0]).toHaveAttribute('href', `/v1/products/${summaries[0].handle}`)
    expect(screen.getByRole('contentinfo')).toHaveTextContent('Back to top')
  })

  it("builds every version's home page from the stakeholder's sections", () => {
    renderAt('/v3')
    expect(screen.getByRole('heading', { level: 1, name: 'Regal. Radiant. Modern.' })).toBeInTheDocument()
    for (const name of [/shop by occasion/i, /named\. curated\. recognisable\./i, /chosen for your outfit/i, 'Not sure which set is yours?']) {
      expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument()
    }
    expect(screen.getByRole('region', { name: 'What we promise' })).toBeInTheDocument()
    expect(screen.getAllByText('Sample').length).toBeGreaterThan(0)
  })

  it('gives v1 the column footer', () => {
    renderAt('/v1')
    expect(screen.getByRole('navigation', { name: 'Care' })).toHaveTextContent('Returns')
  })

  it('adds the styling, pairing and sample details to the product page', () => {
    renderAt(`/v1/products/${handle}`)
    expect(screen.getByRole('link', { name: 'Will this suit my outfit?' })).toHaveAttribute('href', '/contact#styling')
    expect(screen.getByRole('heading', { level: 2, name: 'Finish it quietly.' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /what.s included/i })).toBeInTheDocument()
  })

  it('shows a Product with Add to bag in the version layout', () => {
    renderAt(`/v2/products/${handle}`)
    expect(screen.getByRole('heading', { level: 1, name: fixtureProduct(handle).title })).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /add to bag|sold out/i })[0]).toBeInTheDocument()
  })

  it('switches version on the same page and links to the live page', () => {
    renderAt(`/v2/products/${handle}`)
    const bar = screen.getByRole('navigation', { name: 'Design mockups' })
    expect(bar).toHaveTextContent('Mockup')
    expect(screen.getByRole('link', { name: 'v3' })).toHaveAttribute('href', `/v3/products/${handle}`)
    expect(screen.getByRole('link', { name: 'Live page' })).toHaveAttribute('href', `/products/${handle}`)
  })

  it('sends any other mockup path to the live page', () => {
    renderAt('/v1/shop')
    expect(screen.getByRole('heading', { name: 'Live shop' })).toBeInTheDocument()
  })
})
