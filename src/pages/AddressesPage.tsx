import { useState, useCallback, useMemo } from 'react'
import { PageShell } from '@/components/layout/PageShell'
import {
  fieldInputClass,
  panelClass,
  primaryButtonClass,
  secondaryButtonClass,
  textLinkClass,
} from '@/components/layout/styles'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { Plus, PencilSimple, Trash, Star, AddressBook } from '@phosphor-icons/react'
import {
  useAddresses,
  useCreateAddress,
  useUpdateAddress,
  useDeleteAddress,
  type Address,
  type AddressInput,
} from '@/lib/customer'
import { toast } from 'sonner'
import { AccountGate } from './account/AccountGate'
import { getCountryOptions } from './account/countries'

interface FormState {
  firstName: string
  lastName: string
  address1: string
  address2: string
  company: string
  city: string
  zoneCode: string
  countryCode: string
  zip: string
  phoneNumber: string
  makeDefault: boolean
}

const EMPTY_FORM: FormState = {
  firstName: '',
  lastName: '',
  address1: '',
  address2: '',
  company: '',
  city: '',
  zoneCode: '',
  countryCode: '',
  zip: '',
  phoneNumber: '',
  makeDefault: false,
}

function toInput(f: FormState): AddressInput {
  return {
    firstName: f.firstName,
    lastName: f.lastName,
    address1: f.address1,
    address2: f.address2,
    company: f.company,
    city: f.city,
    zoneCode: f.zoneCode,
    countryCode: f.countryCode,
    zip: f.zip,
    phoneNumber: f.phoneNumber,
  }
}

const regionNames = new Intl.DisplayNames(['en'], { type: 'region' })
function countryName(code: string | null): string {
  if (!code) return ''
  try {
    return regionNames.of(code) ?? code
  } catch {
    return code
  }
}

export function AddressesPage() {
  return (
    <AccountGate signedOutMessage="Please sign in to manage your addresses.">
      <AddressesContent />
    </AccountGate>
  )
}

function AddressesContent() {
  const { data } = useAddresses()
  const createAddress = useCreateAddress()
  const updateAddress = useUpdateAddress()
  const deleteAddress = useDeleteAddress()
  const countries = useMemo(() => getCountryOptions(), [])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [formData, setFormData] = useState<FormState>(EMPTY_FORM)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const addresses = data?.addresses ?? []
  const defaultAddressId = data?.defaultAddressId ?? null

  const startEdit = useCallback(
    (address: Address) => {
      setEditingId(address.id)
      setIsCreating(false)
      setFormData({
        firstName: address.firstName ?? '',
        lastName: address.lastName ?? '',
        address1: address.address1 ?? '',
        address2: address.address2 ?? '',
        company: address.company ?? '',
        city: address.city ?? '',
        zoneCode: address.zoneCode ?? '',
        countryCode: address.countryCode ?? '',
        zip: address.zip ?? '',
        phoneNumber: address.phoneNumber ?? '',
        makeDefault: address.id === defaultAddressId,
      })
    },
    [defaultAddressId],
  )

  const startCreate = useCallback(() => {
    setIsCreating(true)
    setEditingId(null)
    setFormData(EMPTY_FORM)
  }, [])

  const cancelForm = useCallback(() => {
    setIsCreating(false)
    setEditingId(null)
    setFormData(EMPTY_FORM)
  }, [])

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      if (isSubmitting) return
      setIsSubmitting(true)
      try {
        if (editingId) {
          await updateAddress.mutateAsync({
            id: editingId,
            address: toInput(formData),
            defaultAddress: formData.makeDefault,
          })
          toast.success('Address updated')
        } else {
          await createAddress.mutateAsync({ address: toInput(formData), defaultAddress: formData.makeDefault })
          toast.success('Address added')
        }
        cancelForm()
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Failed to save address.')
      } finally {
        setIsSubmitting(false)
      }
    },
    [editingId, formData, createAddress, updateAddress, cancelForm, isSubmitting],
  )

  const handleDelete = useCallback(
    async (id: string) => {
      try {
        await deleteAddress.mutateAsync(id)
        toast.success('Address removed')
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Failed to delete address.')
      }
    },
    [deleteAddress],
  )

  const showForm = isCreating || !!editingId

  const addButton = (
    <button type="button" onClick={startCreate} className={primaryButtonClass}>
      <Plus className="mr-2 size-4" aria-hidden="true" /> Add address
    </button>
  )

  return (
    <PageShell
      title="Addresses"
      breadcrumb={[{ label: 'Account', to: '/account' }, { label: 'Addresses' }]}
      lead="Manage the shipping addresses saved to your account."
      actions={!showForm && addresses.length > 0 ? addButton : undefined}
    >
      {showForm && (
        <div className={`${panelClass} mb-8 max-w-3xl`}>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <h2 className="mb-2 font-heading text-2xl">{editingId ? 'Edit address' : 'New address'}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                placeholder="First name"
                value={formData.firstName}
                onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                className={fieldInputClass}
              />
              <Input
                placeholder="Last name"
                value={formData.lastName}
                onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                className={fieldInputClass}
              />
            </div>
            <Input
              placeholder="Address line 1"
              value={formData.address1}
              onChange={(e) => setFormData({ ...formData, address1: e.target.value })}
              required
              className={fieldInputClass}
            />
            <Input
              placeholder="Address line 2 (optional)"
              value={formData.address2}
              onChange={(e) => setFormData({ ...formData, address2: e.target.value })}
              className={fieldInputClass}
            />
            <Input
              placeholder="Company (optional)"
              value={formData.company}
              onChange={(e) => setFormData({ ...formData, company: e.target.value })}
              className={fieldInputClass}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                placeholder="City"
                value={formData.city}
                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                required
                className={fieldInputClass}
              />
              <Input
                placeholder="Province/State"
                value={formData.zoneCode}
                onChange={(e) => setFormData({ ...formData, zoneCode: e.target.value })}
                className={fieldInputClass}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <select
                aria-label="Country"
                value={formData.countryCode}
                onChange={(e) => setFormData({ ...formData, countryCode: e.target.value })}
                required
                className="h-11 w-full rounded-md border border-input bg-card px-3 text-foreground"
              >
                <option value="">Country</option>
                {countries.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
              <Input
                placeholder="Postal/Zip code"
                value={formData.zip}
                onChange={(e) => setFormData({ ...formData, zip: e.target.value })}
                className={fieldInputClass}
              />
            </div>
            <Input
              placeholder="Phone (optional)"
              value={formData.phoneNumber}
              onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
              className={fieldInputClass}
            />

            <div className="flex min-h-11 items-center gap-2">
              <Checkbox
                id="makeDefault"
                checked={formData.makeDefault}
                onCheckedChange={(checked) => setFormData({ ...formData, makeDefault: checked === true })}
              />
              <label htmlFor="makeDefault" className="text-sm">
                Make this my default address
              </label>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mt-2">
              <button type="submit" disabled={isSubmitting} className={primaryButtonClass}>
                {isSubmitting ? 'Saving...' : 'Save address'}
              </button>
              <button type="button" onClick={cancelForm} className={secondaryButtonClass}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {addresses.length === 0 && !showForm ? (
        <div className={`${panelClass} text-center`}>
          <AddressBook size={36} className="mx-auto mb-4 text-primary" aria-hidden="true" />
          <p className="mb-6 text-muted-foreground">You haven't added any addresses yet.</p>
          {addButton}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {addresses.map((address) => (
            <div key={address.id} className={panelClass}>
              <div className="flex items-start justify-between mb-3">
                <p className="font-bold">
                  {address.firstName} {address.lastName}
                </p>
                {defaultAddressId === address.id && (
                  <span className="flex items-center gap-1 rounded-full bg-primary px-2.5 py-0.5 text-xs text-primary-foreground">
                    <Star size={12} weight="fill" aria-hidden="true" /> Default
                  </span>
                )}
              </div>
              <p className="text-sm text-muted-foreground">{address.address1}</p>
              {address.address2 && (
                <p className="text-sm text-muted-foreground">{address.address2}</p>
              )}
              <p className="text-sm text-muted-foreground">
                {address.city}, {address.zoneCode} {address.zip}
              </p>
              <p className="text-sm text-muted-foreground">{countryName(address.countryCode)}</p>
              {address.phoneNumber && (
                <p className="text-sm text-muted-foreground mt-1">{address.phoneNumber}</p>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-4">
                <button type="button" onClick={() => startEdit(address)} className={`${textLinkClass} gap-1.5`}>
                  <PencilSimple className="size-4" aria-hidden="true" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(address.id)}
                  className="inline-flex min-h-11 items-center gap-1.5 px-2 text-destructive underline underline-offset-4"
                >
                  <Trash className="size-4" aria-hidden="true" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </PageShell>
  )
}
