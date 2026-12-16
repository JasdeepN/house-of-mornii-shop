import type { ReactNode } from 'react'
import { useCustomerSession } from '@/lib/customer'
import { useSignInDialog } from '@/context/SignInDialogContext'
import { PageShell } from '@/components/layout/PageShell'
import { primaryButtonClass } from '@/components/layout/styles'

export function LoadingState() {
  return (
    <PageShell title="Your account" hideTitle width="narrow">
      <p role="status" className="py-20 text-center text-muted-foreground">
        Loading...
      </p>
    </PageShell>
  )
}

function SignedOutPanel({ message }: { message: string }) {
  const { open } = useSignInDialog()
  return (
    <PageShell title="Sign in required" lead={message} width="narrow">
      <button type="button" onClick={open} className={primaryButtonClass}>
        Sign in
      </button>
    </PageShell>
  )
}

/** Shows the loading state or the sign-in panel until the Customer is signed in, then the children. */
export function AccountGate({ signedOutMessage, children }: { signedOutMessage: string; children: ReactNode }) {
  const { session } = useCustomerSession()
  if (session.status === 'loading') return <LoadingState />
  if (session.status === 'signed-out') return <SignedOutPanel message={signedOutMessage} />
  return <>{children}</>
}
