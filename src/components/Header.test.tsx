import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders, userEvent } from '@/test/utils'
import { Header } from './Header'

vi.mock('@/lib/shopify/client', () => ({
  IS_CONFIGURED: true,
  shopifyFetch: vi.fn(),
}))

// Keep the real CartProvider (renderWithProviders uses it) but control the Bag count and spy on openCart
const openCart = vi.fn()
let cartItemCount = 0
vi.mock('@/context/CartContext', async () => {
  const actual = await vi.importActual<typeof import('@/context/CartContext')>('@/context/CartContext')
  return {
    ...actual,
    useCart: () => ({ ...actual.useCart(), itemCount: cartItemCount, openCart }),
  }
})

// Mock useIsMobile to return false (desktop) by default
vi.mock('@/hooks/use-mobile', () => ({
  useIsMobile: () => false,
}))

describe('Header', () => {
  beforeEach(() => {
    cartItemCount = 0
    openCart.mockReset()
  })

  it('shows the announcement strip on every page, with the header itself', () => {
    renderWithProviders(<Header />)
    expect(screen.getByText(/Prices in CAD/)).toBeInTheDocument()
  })

  it('renders BOOK A STYLING link', () => {
    renderWithProviders(<Header />)
    expect(screen.getByRole('link', { name: 'Book a styling' })).toHaveAttribute('href', '/contact#styling')
  })

  it('nav links point to correct routes', () => {
    renderWithProviders(<Header />)

    const shopLink = screen.getByText('Shop').closest('a')
    expect(shopLink).toHaveAttribute('href', '/shop')

    const aboutLink = screen.getByText('About').closest('a')
    expect(aboutLink).toHaveAttribute('href', '/about')

    const collectionsLink = screen.getByText('Collections').closest('a')
    expect(collectionsLink).toHaveAttribute('href', '/collections')

    const contactLink = screen.getByText('Contact').closest('a')
    expect(contactLink).toHaveAttribute('href', '/contact')
  })

  it('renders no theme toggle', () => {
    renderWithProviders(<Header />)
    expect(screen.queryByRole('button', { name: /switch to (light|dark) mode/i })).not.toBeInTheDocument()
  })

  it('shows bag icon', async () => {
    cartItemCount = 1
    const user = userEvent.setup()
    renderWithProviders(<Header />)

    const bag = screen.getByRole('button', { name: 'Bag, 1 item' })
    await user.click(bag)
    expect(openCart).toHaveBeenCalledTimes(1)
  })
})
