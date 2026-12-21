import { useSyncExternalStore } from 'react'
import { currentGhostRenderer, subscribeGhosts, type GhostProps } from '@/lib/dev-ghosts'

/** A placeholder for missing Shopify data. Renders nothing except on the dev store (src/lib/dev-ghosts.ts). */
export function DevGhost(props: GhostProps) {
  const render = useSyncExternalStore(subscribeGhosts, currentGhostRenderer, () => null)
  return render ? <>{render(props)}</> : null
}
