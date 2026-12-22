import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, within } from '@testing-library/react'
import { Routes, Route, Link } from 'react-router-dom'
import { renderWithProviders, userEvent } from '@/test/utils'
import { ProductPage } from './ProductPage'
import { getEdgeCaseProducts, getFixtureCollection, getFixtureProduct } from '@/test/fixtures/shopify-fixtures'

const shopifyFetch = vi.fn()

vi.mock('@/lib/shopify/client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/shopify/client')>('@/lib/shopify/client')
  return {
    ...actual,
    IS_CONFIGURED: true,
    STOREFRONT_MODE: 'token',
    shopifyFetch: (...args: unknown[]) => shopifyFetch(...args),
  }
})

function renderProduct(handle: string) {
  return renderWithProviders(
    <Routes>
      <Route path="/products/:handle" element={<ProductPage />} />
    </Routes>,
    { initialEntries: [`/products/${handle}`] },
  )
}

describe('ProductPage', () => {
  beforeEach(() => {
    shopifyFetch.mockReset()
    shopifyFetch.mockImplementation(async (query: string, variables?: { handle?: string }) => {
      if (query.includes('query ProductByHandle')) {
        return { product: getFixtureProduct(variables?.handle ?? '') }
      }
      if (query.includes('query CollectionByHandle')) {
        return { collection: getFixtureCollection(variables?.handle ?? '') }
      }
      throw new Error(`unmocked query: ${query.slice(0, 40)}`)
    })
  })

  it('renders the Product title and price', async () => {
    renderProduct('aria-pendant')

    const heading = await screen.findByRole('heading', { level: 1, name: 'Aria Pendant' })
    // The buy box: the block that holds the title, type, price and stock line (not the sticky bar or pairing).
    const buyBox = heading.parentElement!
    expect(within(buyBox).getByText('$89.00')).toBeInTheDocument()
  })

  it('shows the primary Collection in the breadcrumb', async () => {
    renderProduct('aria-pendant')
    await screen.findByRole('heading', { level: 1, name: 'Aria Pendant' })

    const nav = screen.getByRole('navigation', { name: /breadcrumb/i })
    expect(within(nav).getByRole('link', { name: 'Everyday' })).toHaveAttribute('href', '/collections/everyday')
  })

  it('pairs it with another piece from its Collection', async () => {
    renderProduct('aria-pendant')

    const pairing = await screen.findByRole('region', { name: 'Finish it quietly.' })
    expect(await within(pairing).findByRole('heading', { level: 3 })).not.toHaveTextContent('Aria Pendant')
    expect(within(pairing).getByRole('link', { name: 'View the piece' }).getAttribute('href')).not.toBe('/products/aria-pendant')
  })

  function renderFrom(from: string) {
    return renderWithProviders(
      <Routes>
        <Route path="/" element={<Link to="/products/aria-pendant" state={{ from }}>Open</Link>} />
        <Route path="/products/:handle" element={<ProductPage />} />
      </Routes>,
      { initialEntries: ['/'] },
    )
  }

  it('links the list level back to the Shop URL it came from, filters included', async () => {
    renderFrom('/shop?type=Necklace')
    await userEvent.setup().click(screen.getByRole('link', { name: 'Open' }))
    await screen.findByRole('heading', { level: 1, name: 'Aria Pendant' })

    const nav = screen.getByRole('navigation', { name: /breadcrumb/i })
    expect(within(nav).getByRole('link', { name: 'Shop' })).toHaveAttribute('href', '/shop?type=Necklace')
    expect(within(nav).queryByRole('link', { name: 'Collections' })).not.toBeInTheDocument()
  })

  it('links back to the Collection it came from, named by its title', async () => {
    renderFrom('/collections/everyday?sort=newest')
    await userEvent.setup().click(screen.getByRole('link', { name: 'Open' }))
    await screen.findByRole('heading', { level: 1, name: 'Aria Pendant' })

    const nav = screen.getByRole('navigation', { name: /breadcrumb/i })
    expect(within(nav).getByRole('link', { name: 'Everyday' })).toHaveAttribute('href', '/collections/everyday?sort=newest')
  })

  it('ignores a from state that is not a list URL', async () => {
    renderFrom('https://elsewhere.example/shop')
    await userEvent.setup().click(screen.getByRole('link', { name: 'Open' }))
    await screen.findByRole('heading', { level: 1, name: 'Aria Pendant' })

    const nav = screen.getByRole('navigation', { name: /breadcrumb/i })
    expect(within(nav).getByRole('link', { name: 'Collections' })).toBeInTheDocument()
  })

  it('has no enquiry section without a Turnstile site key', async () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', '')
    renderProduct('aria-pendant')
    await screen.findByRole('heading', { level: 1, name: 'Aria Pendant' })
    expect(screen.queryByRole('button', { name: /ask about this piece/i })).not.toBeInTheDocument()
  })

  it('reveals the enquiry form from Ask about this piece', async () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key')
    window.turnstile = { render: () => 'w', reset: () => {}, remove: () => {} }
    renderProduct('aria-pendant')
    await screen.findByRole('heading', { level: 1, name: 'Aria Pendant' })

    const toggle = screen.getByRole('button', { name: /ask about this piece/i })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await userEvent.setup().click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByLabelText('Message')).toBeInTheDocument()
    delete window.turnstile
    vi.unstubAllEnvs()
  })

  it('shows the photo of the colour the Shopper picks', async () => {
    const multi = getEdgeCaseProducts().find((p) => p.handle === 'multi-variant-product')
    shopifyFetch.mockImplementation(async (query: string) => {
      if (query.includes('query ProductByHandle')) return { product: multi }
      return { products: { edges: [], pageInfo: { hasNextPage: false, endCursor: null } } }
    })
    renderProduct('multi-variant-product')
    await screen.findByRole('heading', { level: 1, name: 'Product With Multiple Variants' })
    const mainPhoto = () => screen.getAllByRole('img').find((img) => img.getAttribute('src')?.includes('width=1200'))
    expect(mainPhoto()).toHaveAttribute('alt', 'Multi-Variant')

    await userEvent.setup().click(screen.getByRole('button', { name: 'Silver' }))
    expect(mainPhoto()).toHaveAttribute('alt', 'Multi-Variant-2')
  })
})
