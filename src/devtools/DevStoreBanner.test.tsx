import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { DevStoreBanner } from './DevStoreBanner'
import { HIGHLIGHT_KEY } from './problems'
import { product, summary } from './test-products'

const free = { min: { amount: '0.0', currencyCode: 'CAD' }, max: { amount: '0.0', currencyCode: 'CAD' }, isRange: false, compareAt: null, percentOff: 0 }

/** Runs the queued requestAnimationFrame refresh. */
const frame = () => act(() => new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 0))))

function setup(path: string, page: React.ReactNode, fill: (c: QueryClient) => void) {
  const client = new QueryClient()
  fill(client)
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <DevStoreBanner />
        <main>{page}</main>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('DevStoreBanner', () => {
  beforeEach(() => localStorage.removeItem(HIGHLIGHT_KEY))
  afterEach(() => localStorage.removeItem(HIGHLIGHT_KEY))

  it('says this is the dev store, with the highlight button off', () => {
    setup('/', null, () => {})
    const banner = screen.getByRole('complementary', { name: 'Dev store' })
    expect(banner).toHaveAttribute('data-dev-store-banner')
    expect(banner).toHaveTextContent('Dev store. This is the test site, not the live shop.')
    expect(within(banner).getByRole('button', { name: 'Highlight problems' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.queryByRole('complementary', { name: 'Problems on this page' })).not.toBeInTheDocument()
  })

  it('publishes its height so the header sticks under it', () => {
    const { unmount } = setup('/', null, () => {})
    expect(document.documentElement.style.getPropertyValue('--dev-banner-h')).toMatch(/^\d+px$/)
    unmount()
    expect(document.documentElement.style.getPropertyValue('--dev-banner-h')).toBe('')
  })

  it('outlines the problem cards and lists them, numbered, beside the outlines', async () => {
    const cards = (
      <>
        <div className="group" id="ok-card">
          <a data-testid="product-card" href="/products/complete">Complete</a>
        </div>
        <div className="group" id="free-card">
          <a data-testid="product-card" href="/products/free">Free</a>
        </div>
        <p id="stock">Only 2 available <span className="rounded-full">Sample</span></p>
      </>
    )
    setup('/shop', cards, (c) =>
      c.setQueryData(['product-listing', null, 'recommended', null, 12], {
        pages: [{ collection: null, products: [summary({ handle: 'complete' }), summary({ handle: 'free', title: 'Free Earrings', price: free })] }],
        pageParams: [undefined],
      }),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Highlight problems' }))
    await frame()

    const panel = screen.getByRole('complementary', { name: 'Problems on this page' })
    expect(within(panel).getByRole('heading')).toHaveTextContent('2 to fix on this page')
    const items = within(panel).getAllByRole('listitem').map((li) => li.textContent)
    expect(items).toEqual([
      '1Wrong · Free EarringsPrice is $0.00',
      '2Sample · This pageFor show only, not real data: "Only 2 available"',
    ])
    expect(document.getElementById('free-card')).toHaveAttribute('data-dev-problem', 'wrong')
    expect(document.getElementById('stock')).toHaveAttribute('data-dev-problem', 'sample')
    expect(document.getElementById('ok-card')).not.toHaveAttribute('data-dev-problem')
    expect(screen.getByRole('button', { name: 'Hide problems (2)' })).toHaveAttribute('aria-pressed', 'true')
    expect(localStorage.getItem(HIGHLIGHT_KEY)).toBe('1')

    await userEvent.click(within(panel).getByRole('button', { name: 'Hide list' }))
    expect(within(panel).queryByRole('listitem')).not.toBeInTheDocument()
    expect(document.getElementById('free-card')).toHaveAttribute('data-dev-problem', 'wrong')
    await userEvent.click(within(panel).getByRole('button', { name: 'Show list' }))
    expect(within(panel).getAllByRole('listitem')).toHaveLength(2)

    await userEvent.click(within(panel).getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('complementary', { name: 'Problems on this page' })).not.toBeInTheDocument()
    expect(document.querySelector('[data-dev-problem]')).toBeNull()
    expect(localStorage.getItem(HIGHLIGHT_KEY)).toBeNull()
  })

  it("on a Product page, flags the Product's own gaps, including empty detail fields", async () => {
    localStorage.setItem(HIGHLIGHT_KEY, '1')
    const page = (
      <div className="grid">
        <div id="gallery">photos</div>
        <div id="info">
          <div>
            <h1>Bagh Choker Set</h1>
          </div>
        </div>
      </div>
    )
    setup('/products/bagh-choker-set', page, (c) =>
      c.setQueryData(['product', 'bagh-choker-set'], product({ images: [summary().images[0]], specs: [] })),
    )
    await frame()
    const items = within(screen.getByRole('complementary', { name: 'Problems on this page' }))
      .getAllByRole('listitem')
      .map((li) => li.textContent)
    expect(items).toEqual([
      '1Missing · Bagh Choker SetOnly one photo',
      '2Missing · Bagh Choker SetEmpty detail fields: Base metal, Plating, Stones, Weight, Clasp type',
    ])
    expect(document.getElementById('gallery')).toHaveAttribute('data-dev-problem', 'missing')
    expect(document.getElementById('info')).toHaveAttribute('data-dev-problem', 'missing')
  })
})
