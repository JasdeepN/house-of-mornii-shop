import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useEffect, lazy, Suspense } from 'react'
import { AnimatePresence } from 'framer-motion'
import { Header } from '@/components/Header'
import { Footer } from '@/components/Footer'
import { CartFlyout } from '@/components/CartFlyout'
import { ScrollToHash } from '@/components/ScrollToHash'
import { PageTransition } from '@/components/PageTransition'
import { Toaster } from 'sonner'
import { trackPageView } from '@/lib/analytics'
import { JsonLd, organizationSchema } from '@/components/JsonLd'
import { WelcomePopup } from '@/components/WelcomePopup'
import { CustomerSessionProvider } from '@/lib/customer'
import { SignInDialogProvider } from '@/context/SignInDialogContext'
import { CartProvider } from '@/context/CartContext'

// Route-level code splitting — each page loads on demand
const HomePage = lazy(() => import('@/pages/HomePage').then((m) => ({ default: m.HomePage })))
const ShopPage = lazy(() => import('@/pages/ShopPage').then((m) => ({ default: m.ShopPage })))
const CollectionsPage = lazy(() => import('@/pages/CollectionsPage').then((m) => ({ default: m.CollectionsPage })))
const CollectionPage = lazy(() => import('@/pages/CollectionPage').then((m) => ({ default: m.CollectionPage })))
const ProductPage = lazy(() => import('@/pages/ProductPage').then((m) => ({ default: m.ProductPage })))
const AboutPage = lazy(() => import('@/pages/AboutPage').then((m) => ({ default: m.AboutPage })))
const ContactPage = lazy(() => import('@/pages/ContactPage').then((m) => ({ default: m.ContactPage })))
const PolicyPage = lazy(() => import('@/pages/PolicyPage').then((m) => ({ default: m.PolicyPage })))
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })))
const CartPage = lazy(() => import('@/pages/CartPage').then((m) => ({ default: m.CartPage })))
// Internal diagnostics: only bundled into dev builds, never routed in production.
const HealthPage = import.meta.env.DEV
  ? lazy(() => import('@/pages/HealthPage').then((m) => ({ default: m.HealthPage })))
  : null
const AccountPage = lazy(() => import('@/pages/AccountPage').then((m) => ({ default: m.AccountPage })))
const AccountDetailsPage = lazy(() => import('@/pages/AccountDetailsPage').then((m) => ({ default: m.AccountDetailsPage })))
const AddressesPage = lazy(() => import('@/pages/AddressesPage').then((m) => ({ default: m.AddressesPage })))
const OrdersPage = lazy(() => import('@/pages/OrdersPage').then((m) => ({ default: m.OrdersPage })))
const OrderDetailPage = lazy(() => import('@/pages/OrderDetailPage').then((m) => ({ default: m.OrderDetailPage })))

/** Shown while a page's code loads: blank space the height of a page, so the footer doesn't jump up. */
function RouteLoader() {
  return <div className="min-h-[70vh]" role="status" aria-busy="true" aria-label="Loading" />
}

/** The design mockups once lived at /v1–/v3 (Dec 2026); v1 is now the real design, so old links open the live page. */
function OldMockupLink() {
  const { pathname, search } = useLocation()
  const live = pathname.replace(/^\/v[123]/, '') || '/'
  return <Navigate to={`${live}${search}`} replace />
}

function AnimatedRoutes() {
  const location = useLocation()

  // Track page views on route change
  useEffect(() => {
    trackPageView(location.pathname, document.title)
  }, [location.pathname])

  return (
    <AnimatePresence mode="wait">
      <PageTransition key={location.pathname}>
        <Suspense fallback={<RouteLoader />}>
          <Routes location={location}>
            <Route path="/" element={<HomePage />} />
            <Route path="/shop" element={<ShopPage />} />
            <Route path="/collections" element={<CollectionsPage />} />
            <Route path="/collections/:handle" element={<CollectionPage />} />
            <Route path="/products/:handle" element={<ProductPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="/account/details" element={<AccountDetailsPage />} />
            <Route path="/account/addresses" element={<AddressesPage />} />
            <Route path="/account/orders" element={<OrdersPage />} />
            <Route path="/account/orders/:orderId" element={<OrderDetailPage />} />
            <Route path="/policies/refund" element={<PolicyPage kind="refund" />} />
            <Route path="/policies/shipping" element={<PolicyPage kind="shipping" />} />
            <Route path="/policies/privacy" element={<PolicyPage kind="privacy" />} />
            <Route path="/policies/terms" element={<PolicyPage kind="terms" />} />
            {HealthPage && <Route path="/_health" element={<HealthPage />} />}
            {['v1', 'v2', 'v3'].map((v) => (
              <Route key={v} path={`/${v}/*`} element={<OldMockupLink />} />
            ))}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </PageTransition>
    </AnimatePresence>
  )
}

function AppContent() {
  return (
    <>
      <div className="relative" style={{ zIndex: 2 }}>
        <Header />
        <ScrollToHash />
        <main>
          <AnimatedRoutes />
        </main>
        <Footer />
      </div>
      <CartFlyout />
      <WelcomePopup />

      <Toaster
        position="bottom-right"
        toastOptions={{
          style: {
            background: 'oklch(0.22 0.03 210)',
            border: '1px solid oklch(1 0 0 / 0.1)',
            color: 'oklch(0.90 0.01 210)',
          },
        }}
      />
    </>
  )
}

function App() {
  return (
    <BrowserRouter>
      <CustomerSessionProvider>
        <SignInDialogProvider>
          <CartProvider>
            <JsonLd data={organizationSchema()} />
            <AppContent />
          </CartProvider>
        </SignInDialogProvider>
      </CustomerSessionProvider>
    </BrowserRouter>
  )
}

export default App
