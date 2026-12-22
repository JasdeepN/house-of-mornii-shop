import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { CartProvider, useCart } from './CartContext'
import type { ReactNode } from 'react'
import { getFixtureProducts } from '@/test/fixtures/shopify-fixtures'
import { toast } from 'sonner'
import { waitFor } from '@testing-library/react'
import {
  CART_CREATE_MUTATION,
  CART_LINES_ADD_MUTATION,
  CART_LINES_UPDATE_MUTATION,
  CART_LINES_REMOVE_MUTATION,
  CART_QUERY,
  type ShopifyCart,
  type ShopifyCartLine,
} from '@/lib/shopify'
import type { ShopifyProductVariant } from '@/lib/shopify/types'

const shopifyFetch = vi.fn()
const CART_ID_KEY = 'hom-cart-id'

vi.mock('@/lib/shopify/client', () => ({
  IS_CONFIGURED: true,
  shopifyFetch: (...args: unknown[]) => shopifyFetch(...args),
}))

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  })
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <MemoryRouter>
        <QueryClientProvider client={queryClient}>
          <CartProvider>{children}</CartProvider>
        </QueryClientProvider>
      </MemoryRouter>
    )
  }
}

// Build a mock ShopifyCart response from a set of lines, mirroring the
// shape the real Storefront API cart mutations return.
let _lineId = 0
function makeLine(variantId: string, quantity: number): ShopifyCartLine {
  const products = getFixtureProducts()
  const product = products.find((p) =>
    p.variants.edges.some((e) => e.node.id === variantId),
  )!
  const variant = product.variants.edges[0].node as ShopifyProductVariant
  const price = variant.price
  return {
    id: `line-${++_lineId}`,
    quantity,
    merchandise: {
      id: variant.id,
      title: variant.title,
      product: {
        handle: product.handle,
        title: product.title,
        featuredImage: product.featuredImage,
      },
      price,
      selectedOptions: variant.selectedOptions,
      image: variant.image,
    },
    cost: {
      totalAmount: {
        amount: (parseFloat(price.amount) * quantity).toFixed(2),
        currencyCode: price.currencyCode,
      },
      amountPerQuantity: price,
    },
  }
}

function makeCart(lines: ShopifyCartLine[]): ShopifyCart {
  const totalQuantity = lines.reduce((sum, l) => sum + l.quantity, 0)
  const subtotal = lines.reduce(
    (sum, l) => sum + parseFloat(l.cost.totalAmount.amount),
    0,
  )
  return {
    id: 'gid://shopify/Cart/test-cart',
    checkoutUrl: 'https://checkout.example.com',
    totalQuantity,
    lines: { edges: lines.map((l) => ({ node: l })) },
    cost: {
      subtotalAmount: { amount: subtotal.toFixed(2), currencyCode: 'CAD' },
      totalAmount: { amount: subtotal.toFixed(2), currencyCode: 'CAD' },
      totalTaxAmount: null,
    },
  }
}

describe('useCart', () => {
  beforeEach(() => {
    shopifyFetch.mockReset()
    localStorage.clear()
  })

  it('starts with empty cart', () => {
    const { result } = renderHook(() => useCart(), {
      wrapper: createWrapper(),
    })

    expect(result.current.cart).toBeNull()
    expect(result.current.itemCount).toBe(0)
    expect(result.current.isLoading).toBe(false)
    expect(result.current.isCartOpen).toBe(false)
    expect(shopifyFetch).not.toHaveBeenCalled()
  })
})

describe('Cart operations (token mode, shopifyFetch mocked)', () => {
  beforeEach(() => {
    shopifyFetch.mockReset()
    localStorage.clear()
  })

  it('addToCart creates a cart with one item', async () => {
    const { result } = renderHook(() => useCart(), {
      wrapper: createWrapper(),
    })

    const variantId = getFixtureProducts()[0].variants.edges[0].node.id
    const line = makeLine(variantId, 1)
    shopifyFetch.mockResolvedValueOnce({
      cartCreate: { cart: makeCart([line]), userErrors: [] },
    })

    await act(async () => {
      await result.current.addToCart(variantId)
    })

    expect(shopifyFetch).toHaveBeenCalledTimes(1)
    expect(shopifyFetch).toHaveBeenCalledWith(CART_CREATE_MUTATION, {
      lines: [{ merchandiseId: variantId, quantity: 1 }],
    })
    expect(localStorage.getItem(CART_ID_KEY)).toBe('gid://shopify/Cart/test-cart')
    expect(result.current.itemCount).toBe(1)
    expect(result.current.isCartOpen).toBe(true)
  })

  it('addToCart increases quantity for same variant', async () => {
    const { result } = renderHook(() => useCart(), {
      wrapper: createWrapper(),
    })

    const variantId = getFixtureProducts()[0].variants.edges[0].node.id

    shopifyFetch.mockResolvedValueOnce({
      cartCreate: { cart: makeCart([makeLine(variantId, 1)]), userErrors: [] },
    })
    await act(async () => {
      await result.current.addToCart(variantId)
    })

    const existingLineId = result.current.cart!.lines.edges[0].node.id
    shopifyFetch.mockResolvedValueOnce({
      cartLinesAdd: {
        cart: makeCart([{ ...makeLine(variantId, 3), id: existingLineId }]),
        userErrors: [],
      },
    })
    await act(async () => {
      await result.current.addToCart(variantId, 2)
    })

    expect(shopifyFetch).toHaveBeenCalledTimes(2)
    expect(shopifyFetch).toHaveBeenLastCalledWith(CART_LINES_ADD_MUTATION, {
      cartId: 'gid://shopify/Cart/test-cart',
      lines: [{ merchandiseId: variantId, quantity: 2 }],
    })
    expect(result.current.itemCount).toBe(3)
  })

  it('updateLineItem changes quantity', async () => {
    const { result } = renderHook(() => useCart(), {
      wrapper: createWrapper(),
    })

    const variantId = getFixtureProducts()[0].variants.edges[0].node.id
    shopifyFetch.mockResolvedValueOnce({
      cartCreate: { cart: makeCart([makeLine(variantId, 1)]), userErrors: [] },
    })
    await act(async () => {
      await result.current.addToCart(variantId)
    })

    const lineId = result.current.cart!.lines.edges[0].node.id
    shopifyFetch.mockResolvedValueOnce({
      cartLinesUpdate: {
        cart: makeCart([{ ...makeLine(variantId, 5), id: lineId }]),
        userErrors: [],
      },
    })

    await act(async () => {
      await result.current.updateLineItem(lineId, 5)
    })

    expect(shopifyFetch).toHaveBeenLastCalledWith(CART_LINES_UPDATE_MUTATION, {
      cartId: 'gid://shopify/Cart/test-cart',
      lines: [{ id: lineId, quantity: 5 }],
    })
    expect(result.current.cart!.lines.edges[0].node.quantity).toBe(5)
    expect(result.current.itemCount).toBe(5)
  })

  it('removeLineItem removes the item from cart', async () => {
    const { result } = renderHook(() => useCart(), {
      wrapper: createWrapper(),
    })

    const variantId = getFixtureProducts()[0].variants.edges[0].node.id
    shopifyFetch.mockResolvedValueOnce({
      cartCreate: { cart: makeCart([makeLine(variantId, 1)]), userErrors: [] },
    })
    await act(async () => {
      await result.current.addToCart(variantId)
    })

    const lineId = result.current.cart!.lines.edges[0].node.id
    expect(localStorage.getItem(CART_ID_KEY)).toBe('gid://shopify/Cart/test-cart')
    shopifyFetch.mockResolvedValueOnce({
      cartLinesRemove: { cart: null, userErrors: [] },
    })

    await act(async () => {
      await result.current.removeLineItem(lineId)
    })

    expect(shopifyFetch).toHaveBeenLastCalledWith(CART_LINES_REMOVE_MUTATION, {
      cartId: 'gid://shopify/Cart/test-cart',
      lineIds: [lineId],
    })
    expect(result.current.cart).toBeNull()
    expect(localStorage.getItem(CART_ID_KEY)).toBeNull()
  })

  it('addToCart resolves true on success', async () => {
    const { result } = renderHook(() => useCart(), { wrapper: createWrapper() })
    const variantId = getFixtureProducts()[0].variants.edges[0].node.id
    shopifyFetch.mockResolvedValueOnce({
      cartCreate: { cart: makeCart([makeLine(variantId, 1)]), userErrors: [] },
    })

    let added: boolean | undefined
    await act(async () => {
      added = await result.current.addToCart(variantId)
    })

    expect(added).toBe(true)
  })

  it('addToCart resolves false when Shopify returns userErrors', async () => {
    const { result } = renderHook(() => useCart(), { wrapper: createWrapper() })
    const variantId = getFixtureProducts()[0].variants.edges[0].node.id
    shopifyFetch.mockResolvedValueOnce({
      cartCreate: { cart: null, userErrors: [{ message: 'Sold out' }] },
    })

    let added: boolean | undefined
    await act(async () => {
      added = await result.current.addToCart(variantId)
    })

    expect(added).toBe(false)
    expect(result.current.cart).toBeNull()
  })

  it('addToCart resolves false when the request fails', async () => {
    const { result } = renderHook(() => useCart(), { wrapper: createWrapper() })
    const variantId = getFixtureProducts()[0].variants.edges[0].node.id
    shopifyFetch.mockRejectedValueOnce(new Error('network'))

    let added: boolean | undefined
    await act(async () => {
      added = await result.current.addToCart(variantId)
    })

    expect(added).toBe(false)
  })
})

describe('Cart and sign-in', () => {
  beforeEach(() => {
    shopifyFetch.mockReset()
    localStorage.clear()
  })

  it('keeps hom-cart-id and never sends cartBuyerIdentityUpdate', async () => {
    localStorage.setItem('hom-cart-id', 'gid://shopify/Cart/test-cart')
    shopifyFetch.mockResolvedValue({ cart: makeCart([]) })

    const { result } = renderHook(() => useCart(), { wrapper: createWrapper() })
    await act(async () => {})

    expect(result.current.cart).not.toBeNull()
    expect(localStorage.getItem('hom-cart-id')).toBe('gid://shopify/Cart/test-cart')
    for (const call of shopifyFetch.mock.calls) {
      expect(String(call[0])).not.toContain('cartBuyerIdentityUpdate')
    }
  })
})

describe('Restoring the saved bag on load', () => {
  const savedId = 'gid://shopify/Cart/saved'

  beforeEach(() => {
    shopifyFetch.mockReset()
    localStorage.clear()
    localStorage.setItem(CART_ID_KEY, savedId)
  })

  it('loads the saved bag by its id', async () => {
    const variantId = getFixtureProducts()[0].variants.edges[0].node.id
    const saved = { ...makeCart([makeLine(variantId, 2)]), id: savedId }
    shopifyFetch.mockResolvedValue({ cart: saved })
    const { result } = renderHook(() => useCart(), { wrapper: createWrapper() })

    await waitFor(() => expect(result.current.cart).not.toBeNull())
    expect(shopifyFetch).toHaveBeenCalledWith(CART_QUERY, { cartId: savedId })
    expect(result.current.itemCount).toBe(2)
    expect(localStorage.getItem(CART_ID_KEY)).toBe(savedId)
  })

  it('forgets a saved bag that Shopify no longer has, so the next add starts a new one', async () => {
    shopifyFetch.mockResolvedValue({ cart: null })
    const { result } = renderHook(() => useCart(), { wrapper: createWrapper() })

    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(shopifyFetch).toHaveBeenCalledWith(CART_QUERY, { cartId: savedId })
    expect(localStorage.getItem(CART_ID_KEY)).toBeNull()
    expect(result.current.cart).toBeNull()
  })

  it('forgets the saved bag and tells the Shopper when loading it fails', async () => {
    const toastError = vi.spyOn(toast, 'error').mockImplementation(() => 'id')
    shopifyFetch.mockRejectedValue(new Error('Network request failed'))
    const { result } = renderHook(() => useCart(), { wrapper: createWrapper() })

    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(localStorage.getItem(CART_ID_KEY)).toBeNull()
    expect(result.current.cart).toBeNull()
    expect(toastError).toHaveBeenCalledWith('Failed to load your bag. Please refresh the page.')
    toastError.mockRestore()
  })
})
