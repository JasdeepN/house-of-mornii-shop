import { Link } from 'react-router-dom'
import { PageShell } from '@/components/layout/PageShell'
import { textLinkClass } from '@/components/layout/styles'
import { usePolicy, type PolicyKind } from '@/lib/shopify'
import { sanitizeRichText } from '@/lib/sanitize-html'
import { useSEO } from '@/hooks/useSEO'

const POLICY_PAGES: { kind: PolicyKind; label: string; path: string }[] = [
  { kind: 'refund', label: 'Refund policy', path: '/policies/refund' },
  { kind: 'shipping', label: 'Shipping policy', path: '/policies/shipping' },
  { kind: 'privacy', label: 'Privacy policy', path: '/policies/privacy' },
  { kind: 'terms', label: 'Terms of service', path: '/policies/terms' },
]

/** One of the store's own policies, written in Shopify admin and shown here as-is. */
export function PolicyPage({ kind }: { kind: PolicyKind }) {
  const page = POLICY_PAGES.find((p) => p.kind === kind)!
  const { data: policy, isPending, isError } = usePolicy(kind)
  const title = policy?.title || page.label

  useSEO({ title, description: `${page.label} for House of Mornii.` })

  return (
    <PageShell title={title} breadcrumb={[{ label: title }]} width="narrow">
      {isPending ? (
        <p className="text-muted-foreground" role="status">
          Loading the policy…
        </p>
      ) : policy ? (
        <div
          data-testid="policy-body"
          className="prose max-w-none break-words [overflow-wrap:anywhere] text-base leading-relaxed text-foreground [&_a]:text-primary [&_a]:underline [&_h2]:mt-10 [&_h2]:font-heading [&_h2]:text-2xl [&_h3]:mt-6 [&_h3]:font-heading [&_h3]:text-xl [&_ol]:mt-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mt-4 [&_ul]:mt-4 [&_ul]:list-disc [&_ul]:pl-6"
          dangerouslySetInnerHTML={{ __html: sanitizeRichText(policy.body) }}
        />
      ) : (
        <div>
          <p className="text-base text-muted-foreground">
            {isError ? "We couldn't load this policy. Please try again shortly." : "This policy hasn't been published yet."}
          </p>
          <Link to="/contact" className={`mt-4 ${textLinkClass}`}>
            Contact us
          </Link>
        </div>
      )}
    </PageShell>
  )
}
