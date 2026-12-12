import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom'
import { useEffect, lazy, Suspense, useState } from 'react'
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
import { CartProvider } from '@/context/CartContext'
import { CustomerAuthProvider } from '@/context/CustomerAuthContext'
import { LoginModal } from '@/components/LoginModal'
import { RegisterModal } from '@/components/RegisterModal'
import { PasswordRecoveryModal } from '@/components/PasswordRecoveryModal'

// Route-level code splitting — each page loads on demand
const HomePage = lazy(() => import('@/pages/HomePage').then((m) => ({ default: m.HomePage })))
const ShopPage = lazy(() => import('@/pages/ShopPage').then((m) => ({ default: m.ShopPage })))
const CollectionsPage = lazy(() => import('@/pages/CollectionsPage').then((m) => ({ default: m.CollectionsPage })))
const CollectionPage = lazy(() => import('@/pages/CollectionPage').then((m) => ({ default: m.CollectionPage })))
const ProductPage = lazy(() => import('@/pages/ProductPage').then((m) => ({ default: m.ProductPage })))
const AboutPage = lazy(() => import('@/pages/AboutPage').then((m) => ({ default: m.AboutPage })))
const ContactPage = lazy(() => import('@/pages/ContactPage').then((m) => ({ default: m.ContactPage })))
const CartPage = lazy(() => import('@/pages/CartPage').then((m) => ({ default: m.CartPage })))
// Internal diagnostics: only bundled into dev builds, never routed in production.
const HealthPage = import.meta.env.DEV
  ? lazy(() => import('@/pages/HealthPage').then((m) => ({ default: m.HealthPage })))
  : null
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })))
const ResetPasswordPage = lazy(() => import('@/pages/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })))
const AccountPage = lazy(() => import('@/pages/AccountPage').then((m) => ({ default: m.AccountPage })))
const AccountDetailsPage = lazy(() => import('@/pages/AccountDetailsPage').then((m) => ({ default: m.AccountDetailsPage })))
const AddressesPage = lazy(() => import('@/pages/AddressesPage').then((m) => ({ default: m.AddressesPage })))
const OrdersPage = lazy(() => import('@/pages/OrdersPage').then((m) => ({ default: m.OrdersPage })))
const OrderDetailPage = lazy(() => import('@/pages/OrderDetailPage').then((m) => ({ default: m.OrderDetailPage })))

function RouteLoader() {
  return (
    <div className="min-h-screen pt-24 pb-16 flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div
          className="w-8 h-8 border-2 border-t-transparent rounded-full animate-spin"
          style={{ borderColor: 'oklch(0.60 0.11 78)', borderTopColor: 'transparent' }}
        />
        <span className="text-xs tracking-[0.3em] uppercase text-muted-foreground">
          Loading...
        </span>
      </div>
    </div>
  )
}

function AnimatedRoutes() {
  const location = useLocation()

  // Track page views on route change. Password-reset links carry a secret
  // token in the path, so only the route prefix is reported.
  useEffect(() => {
    const path = location.pathname.startsWith('/account/reset/') ? '/account/reset' : location.pathname
    trackPageView(path, document.title)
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
            <Route path="/account/orders/:orderNumber" element={<OrderDetailPage />} />
            <Route path="/account/reset/:id/:token" element={<ResetPasswordPage />} />
            {HealthPage && <Route path="/_health" element={<HealthPage />} />}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </PageTransition>
    </AnimatePresence>
  )
}

function AppContent() {
  // Auth modal state — managed at app level to render outside zIndex container
  const [showLogin, setShowLogin] = useState(false)
  const [showRegister, setShowRegister] = useState(false)
  const [showRecovery, setShowRecovery] = useState(false)

  return (
    <>
      <div className="relative" style={{ zIndex: 2 }}>
        <Header onLoginClick={() => setShowLogin(true)} />
        <ScrollToHash />
        <main>
          <AnimatedRoutes />
        </main>
        <Footer />
      </div>
      <CartFlyout />
      <WelcomePopup />

      {/* Auth modals — rendered outside zIndex: 2 container to avoid stacking context trapping */}
      <LoginModal
        open={showLogin}
        onOpenChange={setShowLogin}
        onNavigateToRegister={() => { setShowLogin(false); setShowRegister(true) }}
        onNavigateToRecovery={() => { setShowLogin(false); setShowRecovery(true) }}
      />
      <RegisterModal
        open={showRegister}
        onOpenChange={setShowRegister}
        onNavigateToLogin={() => { setShowRegister(false); setShowLogin(true) }}
      />
      <PasswordRecoveryModal
        open={showRecovery}
        onOpenChange={setShowRecovery}
        onNavigateToLogin={() => { setShowRecovery(false); setShowLogin(true) }}
      />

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
      <CustomerAuthProvider>
        <CartProvider>
          <JsonLd data={organizationSchema()} />
          <AppContent />
        </CartProvider>
      </CustomerAuthProvider>
    </BrowserRouter>
  )
}

export default App
