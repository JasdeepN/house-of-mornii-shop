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

// Shopper pages ship in the main bundle, so moving between them never waits on a download
// (a lazy page showed a blank "Loading" page first). Account pages, which few Shoppers open, load on demand.
import { HomePage } from '@/pages/HomePage'
import { ShopPage } from '@/pages/ShopPage'
import { CollectionsPage } from '@/pages/CollectionsPage'
import { CollectionPage } from '@/pages/CollectionPage'
import { ProductPage } from '@/pages/ProductPage'
import { AboutPage } from '@/pages/AboutPage'
import { ContactPage } from '@/pages/ContactPage'
import { PolicyPage } from '@/pages/PolicyPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { CartPage } from '@/pages/CartPage'

// Internal diagnostics: only bundled into dev builds, never routed in production.
const HealthPage = import.meta.env.DEV
  ? lazy(() => import('@/pages/HealthPage').then((m) => ({ default: m.HealthPage })))
  : null
const AccountPage = lazy(() => import('@/pages/AccountPage').then((m) => ({ default: m.AccountPage })))
const AccountDetailsPage = lazy(() => import('@/pages/AccountDetailsPage').then((m) => ({ default: m.AccountDetailsPage })))
const AddressesPage = lazy(() => import('@/pages/AddressesPage').then((m) => ({ default: m.AddressesPage })))
const OrdersPage = lazy(() => import('@/pages/OrdersPage').then((m) => ({ default: m.OrdersPage })))
const OrderDetailPage = lazy(() => import('@/pages/OrderDetailPage').then((m) => ({ default: m.OrderDetailPage })))

// Design mockups and the photo checker (src/mockups): the dev deploy sets VITE_MOCKUPS, production leaves the code out.
const MOCKUPS = import.meta.env.DEV || import.meta.env.VITE_MOCKUPS === 'true'
const MockupBar = MOCKUPS ? lazy(() => import('@/mockups/MockupBar').then((m) => ({ default: m.MockupBar }))) : null
const MockupLookLink = MOCKUPS
  ? lazy(() => import('@/mockups/MockupLookLink').then((m) => ({ default: m.MockupLookLink })))
  : null
const PhotoCheckPage = MOCKUPS
  ? lazy(() => import('@/mockups/PhotoCheckPage').then((m) => ({ default: m.PhotoCheckPage })))
  : null

// The dev store banner and its "Highlight problems" button (src/devtools): the dev deploy sets VITE_DEV_STORE.
// Production builds leave it as '', so this is false at build time and the banner's code is left out of the bundle
// (deploy-site.yml checks the built files with scripts/check-dev-store-bundle.ts).
const DEV_STORE = import.meta.env.DEV || import.meta.env.VITE_DEV_STORE === 'true'
const DevStoreBanner = DEV_STORE
  ? lazy(() => import('@/devtools/DevStoreBanner').then((m) => ({ default: m.DevStoreBanner })))
  : null

/** Shown while a page's code loads: blank space the height of a page, so the footer doesn't jump up. */
function RouteLoader() {
  return <div className="min-h-[70vh]" role="status" aria-busy="true" aria-label="Loading" />
}

/** In production, /v1–/v3 (the Dec 2026 design mockups) open the live page. On dev they pick a mockup look. */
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
              <Route key={v} path={`/${v}/*`} element={MockupLookLink ? <MockupLookLink /> : <OldMockupLink />} />
            ))}
            {PhotoCheckPage && <Route path="/tools/photo-check" element={<PhotoCheckPage />} />}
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
        {DevStoreBanner && (
          <Suspense fallback={null}>
            <DevStoreBanner />
          </Suspense>
        )}
        {MockupBar && (
          <Suspense fallback={null}>
            <MockupBar />
          </Suspense>
        )}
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
