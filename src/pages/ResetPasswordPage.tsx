import { useState, useEffect, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useCustomerAuth } from '@/context/CustomerAuthContext'
import { useSEO } from '@/hooks/useSEO'

// Shopify's minimum password length for classic customer accounts.
const MIN_PASSWORD_LENGTH = 5

/**
 * Landing page for the link in Shopify's "Customer account password reset"
 * email: /account/reset/{customerId}/{resetToken}. Shopify puts the numeric
 * customer id in the URL; the Storefront API wants its global id.
 */
export function ResetPasswordPage() {
  useSEO({ title: 'Reset password' })
  const { id = '', token = '' } = useParams()
  const navigate = useNavigate()
  const { resetPassword } = useCustomerAuth()

  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Keep the reset token out of analytics and referrers.
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'referrer'
    meta.content = 'no-referrer'
    document.head.appendChild(meta)
    return () => meta.remove()
  }, [])

  const linkIsValid = /^\d+$/.test(id) && token.length > 0

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (isSubmitting) return
    setError(null)

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Your password must be at least ${MIN_PASSWORD_LENGTH} characters.`)
      return
    }
    if (password !== confirm) {
      setError('The passwords do not match.')
      return
    }

    setIsSubmitting(true)
    try {
      await resetPassword(password, token, `gid://shopify/Customer/${id}`)
      navigate('/account', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen pt-32 pb-16 flex items-start justify-center">
      <div className="container mx-auto px-6 max-w-md">
        <h1 className="text-2xl tracking-[0.15em] text-center mb-3">RESET PASSWORD</h1>

        {!linkIsValid ? (
          <div className="text-center">
            <p className="text-muted-foreground mb-8">
              This reset link is incomplete or has expired. Request a new one from the sign-in window.
            </p>
            <Link to="/" className="text-sm tracking-widest uppercase text-accent hover:underline">
              Return home
            </Link>
          </div>
        ) : (
          <>
            <p className="text-muted-foreground text-center mb-8">Choose a new password for your account.</p>
            <form onSubmit={handleSubmit} className="glass-panel p-6 flex flex-col gap-4" noValidate>
              {error && (
                <div role="alert" className="p-3 rounded bg-destructive/10 border border-destructive/20 text-sm text-destructive">
                  {error}
                </div>
              )}
              <div className="flex flex-col gap-2">
                <label htmlFor="reset-password" className="text-xs tracking-widest uppercase text-muted-foreground">
                  New password
                </label>
                <Input
                  id="reset-password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <div className="flex flex-col gap-2">
                <label htmlFor="reset-password-confirm" className="text-xs tracking-widest uppercase text-muted-foreground">
                  Confirm password
                </label>
                <Input
                  id="reset-password-confirm"
                  type="password"
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" disabled={isSubmitting} className="mt-2 tracking-widest">
                {isSubmitting ? 'SAVING...' : 'SET NEW PASSWORD'}
              </Button>
            </form>
          </>
        )}
      </div>
    </div>
  )
}
