import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Routes, Route } from 'react-router-dom'
import { renderWithProviders } from '@/test/utils'
import { NotFoundPage } from './NotFoundPage'
import { ResetPasswordPage } from './ResetPasswordPage'
import { Footer } from '@/components/Footer'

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

beforeEach(() => {
  shopifyFetch.mockReset()
  localStorage.clear()
})

describe('NotFoundPage', () => {
  it('renders a branded 404 that search engines will not index', () => {
    renderWithProviders(<NotFoundPage />)
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Browse the shop' })).toHaveAttribute('href', '/shop')
    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
  })
})

describe('ResetPasswordPage', () => {
  function renderAt(path: string) {
    return renderWithProviders(
      <Routes>
        <Route path="/account/reset/:id/:token" element={<ResetPasswordPage />} />
        <Route path="/account" element={<p>account home</p>} />
      </Routes>,
      { initialEntries: [path] },
    )
  }

  it('sends the Storefront API the customer global id from the email link', async () => {
    shopifyFetch.mockImplementation(async (query: string) => {
      if (query.includes('customerReset')) {
        return { customerReset: { customerAccessToken: { accessToken: 'tok', expiresAt: '2099-01-01T00:00:00Z' }, customerUserErrors: [] } }
      }
      return { customer: null }
    })
    renderAt('/account/reset/12345/abc-token')

    await userEvent.type(screen.getByLabelText('New password'), 'secret123')
    await userEvent.type(screen.getByLabelText('Confirm password'), 'secret123')
    await userEvent.click(screen.getByRole('button', { name: 'SET NEW PASSWORD' }))

    await waitFor(() =>
      expect(shopifyFetch).toHaveBeenCalledWith(expect.stringContaining('customerReset'), {
        id: 'gid://shopify/Customer/12345',
        input: { password: 'secret123', resetToken: 'abc-token' },
      }),
    )
    expect(await screen.findByText('account home')).toBeInTheDocument()
  })

  it('refuses mismatched passwords without calling Shopify', async () => {
    renderAt('/account/reset/12345/abc-token')
    await userEvent.type(screen.getByLabelText('New password'), 'secret123')
    await userEvent.type(screen.getByLabelText('Confirm password'), 'secret124')
    await userEvent.click(screen.getByRole('button', { name: 'SET NEW PASSWORD' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('do not match')
    expect(shopifyFetch).not.toHaveBeenCalledWith(expect.stringContaining('customerReset'), expect.anything())
  })

  it('shows an expired-link message for a malformed customer id', () => {
    renderAt('/account/reset/not-a-number/abc-token')
    expect(screen.getByText(/incomplete or has expired/)).toBeInTheDocument()
    expect(screen.queryByLabelText('New password')).not.toBeInTheDocument()
  })
})

describe('Footer policy links', () => {
  it('links every policy the store has published and skips the rest', async () => {
    shopifyFetch.mockImplementation(async (query: string) => {
      if (query.includes('ShopPolicies')) {
        return {
          shop: {
            privacyPolicy: { title: 'Privacy Policy', handle: 'privacy-policy', url: 'https://shop.example/policies/privacy-policy' },
            refundPolicy: { title: 'Refund Policy', handle: 'refund-policy', url: 'https://shop.example/policies/refund-policy' },
            shippingPolicy: null,
            termsOfService: { title: 'Terms of Service', handle: 'terms-of-service', url: 'https://shop.example/policies/terms-of-service' },
          },
        }
      }
      return {}
    })
    renderWithProviders(<Footer />)

    const nav = await screen.findByRole('navigation', { name: 'Store policies' })
    expect(nav.querySelectorAll('a')).toHaveLength(3)
    expect(screen.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute(
      'href',
      'https://shop.example/policies/privacy-policy',
    )
    expect(screen.queryByText('Shipping Policy')).not.toBeInTheDocument()
  })
})
