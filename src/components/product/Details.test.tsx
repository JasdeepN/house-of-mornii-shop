import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import { setGhostRenderer } from '@/lib/dev-ghosts'
import { Ghost } from '@/devtools/Ghost'
import { product } from '@/devtools/test-products'
import { Details } from './ProductDetails'

const HARIALI =
  '<p>Hariali means fresh greenery.</p>' +
  "<p><strong>What's included</strong></p><ul><li>Pair of earrings</li></ul>" +
  '<p><strong>Details</strong></p><ul><li>Finish: gold-tone</li></ul>' +
  '<p><strong>Styling</strong></p><ul><li>Mint and red, fresh and festive.</li></ul>' +
  '<p><strong>Shipping &amp; care</strong></p><p>Ships within 1 business day, tracked.</p>'

const show = (p: ReturnType<typeof product>) =>
  render(
    <MemoryRouter>
      <Details product={p} />
    </MemoryRouter>,
  )

const open = (name: string) => userEvent.click(screen.getByRole('button', { name }))

describe('Details', () => {
  afterEach(() => act(() => setGhostRenderer(null)))

  it("shows each headed part of the description in its own section, and the store's included part over the sample", async () => {
    show(product({ descriptionHtml: HARIALI, specs: [{ key: 'plating', label: 'Plating', value: '22k gold plated' }] }))
    expect(screen.getByText('Pair of earrings')).toBeInTheDocument()
    expect(screen.queryByText(/Wide choker/)).not.toBeInTheDocument()

    await open('Details and measurements')
    const details = screen.getByRole('region', { name: 'Details and measurements' })
    expect(details).toHaveTextContent('Plating22k gold plated')
    expect(details).toHaveTextContent('Finish: gold-tone')
    for (const elsewhere of ['Hariali means', 'Pair of earrings', 'Mint and red', 'Ships within', 'Choker about 12 cm']) {
      expect(details).not.toHaveTextContent(elsewhere)
    }

    await open('Styling')
    expect(screen.getByRole('region', { name: 'Styling' })).toHaveTextContent('Mint and red, fresh and festive.')
    await open('Shipping, returns and care')
    const care = screen.getByRole('region', { name: 'Shipping, returns and care' })
    expect(care).toHaveTextContent('Ships within 1 business day, tracked.')
    expect(care).not.toHaveTextContent('Sample')
  })

  it('falls back to the sample words where the description has no part', () => {
    show(product({ descriptionHtml: '<p>Just an intro.</p>' }))
    expect(screen.getByText('Sample')).toBeInTheDocument()
    expect(screen.getByText(/Wide choker/)).toBeInTheDocument()
  })

  it('shows no ghosts unless the dev store registered them', async () => {
    show(product({ descriptionHtml: '<p>Just an intro.</p>', specs: [] }))
    expect(screen.queryByText('Missing in Shopify')).not.toBeInTheDocument()
    await open('Details and measurements')
    expect(screen.queryByTestId('product-specs')).not.toBeInTheDocument()
  })

  it('on the dev store, marks each empty detail field and each missing part with a ghost', async () => {
    act(() => setGhostRenderer(Ghost))
    show(product({ descriptionHtml: '<p>Just an intro.</p>', specs: [{ key: 'stones', label: 'Stones', value: 'Kundan' }] }))
    expect(screen.getByText('No \u201cWhat\u2019s included\u201d part in the description')).toBeInTheDocument()

    await open('Details and measurements')
    const specs = screen.getByTestId('product-specs')
    const ghostRows = [...specs.querySelectorAll('[data-dev-ghost="field"] dt')].map((dt) => dt.textContent)
    expect(ghostRows).toEqual(['Base metal', 'Plating', 'Weight', 'Clasp type'])
    expect(specs).toHaveTextContent('StonesKundan')
  })
})
