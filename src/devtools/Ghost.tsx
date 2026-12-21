import type { GhostProps } from '@/lib/dev-ghosts'

/** A faded, dashed placeholder for Shopify data the piece is missing. Dev store only (DevStoreBanner registers it). */
export function Ghost({ kind, label, hint }: GhostProps) {
  const tag = <span className="dev-ghost-tag">Missing in Shopify</span>
  if (kind === 'field') {
    return (
      <div className="contents" data-dev-ghost="field">
        <dt className="dev-ghost-text">{label}</dt>
        <dd className="m-0 flex flex-wrap items-center gap-2">
          <span className="dev-ghost-bar" aria-hidden="true" />
          {tag}
        </dd>
      </div>
    )
  }
  if (kind === 'photo') {
    return (
      <div data-dev-ghost="photo" className="dev-ghost dev-ghost--photo">
        <span className="dev-ghost-text">{label}</span>
        {hint && <span className="dev-ghost-text text-xs">{hint}</span>}
      </div>
    )
  }
  return (
    <div data-dev-ghost="block" className="dev-ghost">
      <span className="flex flex-wrap items-center gap-2">
        {tag}
        <span className="dev-ghost-text">{label}</span>
      </span>
      {hint && <span className="dev-ghost-text text-xs">{hint}</span>}
    </div>
  )
}
