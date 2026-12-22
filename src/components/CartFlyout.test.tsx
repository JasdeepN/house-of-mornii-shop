import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { renderWithProviders, userEvent } from '@/test/utils'
import { CartFlyout } from './CartFlyout'
import { useCart } from '@/context/CartContext'
import { getFixtureProducts } from '@/test/fixtures/shopify-fixtures'
import type { ShopifyProductVariant } from '@/lib/shopify/types'
import { CART_LINES_UPDATE_MUTATION } from '@/lib/shopify'

const shopifyFetch = vi.fn()

vi.mock('@/lib/shopify/client', () => ({
  IS_CONFIGURED: true,
  shopifyFetch: (...args: unknown[]) => shopifyFetch(...args),
}))

function OpenCartWrapper() {
  const { openCart } = useCart()
  return (
    <>
      <button onClick={openCart}>Open</button>
      <CartFlyout />
    </>
  )
}

function PopulatedCartWrapper() {
  const { addToCart, openCart } = useCart()
  const product = getFixtureProducts()[0]
  const variant = product.variants.edges[0].node as ShopifyProductVariant

  return (
    <>
      <button
        onClick={async () => {
          shopifyFetch.mockResolvedValueOnce({
            cartCreate: {
              cart: {
                id: 'gid://shopify/Cart/test-cart',
                checkoutUrl: '',
                totalQuantity: 1,
                lines: {
                  edges: [
                    {
                      node: {
                        id: 'line-1',
                        quantity: 1,
                        merchandise: {
                          id: variant.id,
                          title: variant.title,
                          product: {
                            handle: product.handle,
                            title: product.title,
                            featuredImage: product.featuredImage,
                          },
                          price: variant.price,
                          selectedOptions: variant.selectedOptions,
                          image: variant.image,
                        },
                        cost: {
                          totalAmount: variant.price,
                          amountPerQuantity: variant.price,
                        },
                      },
                    },
                  ],
                },
                cost: {
                  subtotalAmount: variant.price,
                  totalAmount: variant.price,
                  totalTaxAmount: null,
                },
              },
              userErrors: [],
            },
          })
          await addToCart(variant.id)
          openCart()
        }}
      >
        Open with item
      </button>
      <CartFlyout />
    </>
  )
}

describe('CartFlyout', () => {
  beforeEach(() => {
    vi.useRealTimers()
    shopifyFetch.mockReset()
    localStorage.clear()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows empty state text when cart is open and empty', async () => {
    renderWithProviders(<OpenCartWrapper />)
    const user = userEvent.setup()
    await user.click(screen.getByText('Open'))

    expect(await screen.findByText(/your bag is empty/i)).toBeInTheDocument()
    expect(screen.getByText(/browse collections/i)).toBeInTheDocument()
  })

  it('disables checkout when the cart checkout URL is not valid', async () => {
    renderWithProviders(<PopulatedCartWrapper />)
    const user = userEvent.setup()

    await user.click(screen.getByText('Open with item'))

    const checkoutButton = await screen.findByTestId('checkout-button')
    expect(checkoutButton).toHaveAttribute('aria-disabled', 'true')
    expect(checkoutButton).not.toHaveAttribute('href')
  })

  it('makes no free-shipping claim', async () => {
    renderWithProviders(<PopulatedCartWrapper />)
    const user = userEvent.setup()

    await user.click(screen.getByText('Open with item'))
    await screen.findByTestId('checkout-button')

    expect(screen.queryByText(/free shipping/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/away from free/i)).not.toBeInTheDocument()
  })

  it('opens with focus on the dialog, not on Decrease quantity', async () => {
    renderWithProviders(<PopulatedCartWrapper />)
    const user = userEvent.setup()

    await user.click(screen.getByText('Open with item'))
    await screen.findByRole('button', { name: /decrease quantity for aria pendant/i })

    const dialog = screen.getByRole('dialog')
    expect(document.activeElement).toBe(dialog)
  })

  it('accumulates rapid quantity clicks before sending one update', async () => {
    renderWithProviders(<PopulatedCartWrapper />)
    const user = userEvent.setup()

    await user.click(screen.getByText('Open with item'))
    const increaseButton = await screen.findByRole('button', { name: /increase quantity for aria pendant/i })
    await waitFor(() => expect(increaseButton).toBeEnabled())
    shopifyFetch.mockClear()

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    fireEvent.click(increaseButton)
    fireEvent.click(increaseButton)
    fireEvent.click(increaseButton)

    // CartFlyout waits 300ms after the last click before sending the update
    await act(async () => {
      vi.advanceTimersByTime(299)
    })
    expect(shopifyFetch).not.toHaveBeenCalled()

    await act(async () => {
      vi.advanceTimersByTime(1)
    })
    expect(shopifyFetch).toHaveBeenCalledTimes(1)
    expect(shopifyFetch).toHaveBeenCalledWith(CART_LINES_UPDATE_MUTATION, {
      cartId: 'gid://shopify/Cart/test-cart',
      lines: [{ id: 'line-1', quantity: 4 }],
    })
  })
})
