import { useState, useCallback } from 'react'
import { PageShell } from '@/components/layout/PageShell'
import { fieldInputClass, fieldLabelClass, panelClass, primaryButtonClass, textLinkClass } from '@/components/layout/styles'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { useCustomerProfile, useUpdateName, useSetEmailMarketing, type CustomerProfile } from '@/lib/customer'
import { toast } from 'sonner'
import { AccountGate, LoadingState } from './account/AccountGate'

export function AccountDetailsPage() {
  return (
    <AccountGate signedOutMessage="Please sign in to manage your account details.">
      <AccountDetails />
    </AccountGate>
  )
}

function AccountDetails() {
  const { data: profile } = useCustomerProfile()
  if (!profile) return <LoadingState />
  return <DetailsForm profile={profile} />
}

function DetailsForm({ profile }: { profile: CustomerProfile }) {
  const updateName = useUpdateName()
  const setMarketing = useSetEmailMarketing()
  const [firstName, setFirstName] = useState(profile.firstName ?? '')
  const [lastName, setLastName] = useState(profile.lastName ?? '')
  const [subscribed, setSubscribed] = useState(profile.emailAddress?.marketingState === 'SUBSCRIBED')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const accountUrl = import.meta.env.VITE_SHOPIFY_ACCOUNT_URL as string | undefined

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      if (isSubmitting) return
      setIsSubmitting(true)
      try {
        await updateName.mutateAsync({ firstName, lastName })
        toast.success('Account details updated')
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Update failed. Please try again.')
      } finally {
        setIsSubmitting(false)
      }
    },
    [updateName, firstName, lastName, isSubmitting],
  )

  const handleMarketing = useCallback(
    async (checked: boolean) => {
      const previous = subscribed
      setSubscribed(checked)
      try {
        await setMarketing.mutateAsync(checked)
        toast.success(checked ? 'Subscribed to emails' : 'Unsubscribed from emails')
      } catch (err) {
        setSubscribed(previous)
        toast.error(err instanceof Error ? err.message : 'Update failed. Please try again.')
      }
    },
    [setMarketing, subscribed],
  )

  return (
    <PageShell
      title="Account details"
      breadcrumb={[{ label: 'Account', to: '/account' }, { label: 'Account details' }]}
      lead="Update your name and email preferences."
      width="narrow"
    >
      <div className={panelClass}>
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <label htmlFor="firstName" className={fieldLabelClass}>
                First name
              </label>
              <Input id="firstName" value={firstName} onChange={(e) => setFirstName(e.target.value)} className={fieldInputClass} />
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="lastName" className={fieldLabelClass}>
                Last name
              </label>
              <Input id="lastName" value={lastName} onChange={(e) => setLastName(e.target.value)} className={fieldInputClass} />
            </div>
          </div>

          <button type="submit" disabled={isSubmitting} className={`${primaryButtonClass} self-start`}>
            {isSubmitting ? 'Saving...' : 'Save changes'}
          </button>

          <hr className="my-2 border-border" />

          <div className="flex flex-col gap-1">
            <span className={fieldLabelClass}>Email</span>
            <span>{profile.emailAddress?.emailAddress ?? 'Not set'}</span>
          </div>
          <div className="flex flex-col gap-1">
            <span className={fieldLabelClass}>Phone</span>
            <span>{profile.phoneNumber?.phoneNumber ?? 'Not set'}</span>
          </div>
          {accountUrl && (
            <a href={`${accountUrl}/profile`} className={`${textLinkClass} w-fit`}>
              Change email or phone
            </a>
          )}

          <div className="mt-2 flex min-h-11 items-center gap-2">
            <Checkbox
              id="acceptsMarketing"
              checked={subscribed}
              disabled={setMarketing.isPending}
              onCheckedChange={(checked) => handleMarketing(checked === true)}
            />
            <label htmlFor="acceptsMarketing" className="text-sm">
              Email me about new collections and exclusive offers
            </label>
          </div>
        </form>
      </div>
    </PageShell>
  )
}
