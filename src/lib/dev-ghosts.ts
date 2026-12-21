// Slots for the dev store's ghost placeholders: faded boxes that mark Shopify data a piece is missing.
// Pages put a <DevGhost> (src/components/DevGhost.tsx) where the data would show. It renders nothing unless the dev store banner
// (src/devtools, bundled into dev builds only) has registered the renderer, so the live shop never shows one.
import { useSyncExternalStore, type ReactNode } from 'react'

export type GhostKind = 'field' | 'block' | 'photo'

export interface GhostProps {
  kind: GhostKind
  /** What is missing, for example "Base metal" or "What's included". */
  label: string
  /** Where to add it in Shopify, in a few words. */
  hint?: string
}

type Renderer = (props: GhostProps) => ReactNode

let renderer: Renderer | null = null
const listeners = new Set<() => void>()

/** Called by the dev store banner when it mounts (with the renderer) and unmounts (with null). */
export function setGhostRenderer(next: Renderer | null): void {
  renderer = next
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const currentGhostRenderer = () => renderer
const none = () => null

/** Subscribes to changes of the registered renderer. */
export const subscribeGhosts = subscribe

/** True when ghost placeholders show (dev store only). */
export function useDevGhosts(): boolean {
  return useSyncExternalStore(subscribe, currentGhostRenderer, none) !== null
}

