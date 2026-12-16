/**
 * Design mockups on the dev site (Dec 16, 2026): three looks layered over the live design.
 * v3 was "Full photos"; on Dec 16 that became the real design, so v3 now only labels photo frames.
 * Visiting /v1, /v2 or /v3 picks a look for this browser tab; every page then shows it.
 * Only bundled when VITE_MOCKUPS is "true" (the dev deploy) or in local development.
 */

export const LOOKS = [
  { version: 'v1', id: 'peacock', label: 'Peacock' },
  { version: 'v2', id: 'clarity', label: 'Clear text' },
  { version: 'v3', id: 'frames', label: 'Photo sizes' },
] as const

export type LookId = (typeof LOOKS)[number]['id']

const STORAGE_KEY = 'mornii-mockup-look'
const CHANGE_EVENT = 'mornii-mockup-look'

export function lookForVersion(version: string): LookId | null {
  return LOOKS.find((l) => l.version === version)?.id ?? null
}

/** /v2/products/x → /products/x; /v1 → / */
export function livePathFor(pathname: string): string {
  return pathname.replace(/^\/v[123](?=\/|$)/, '') || '/'
}

export function readLook(): LookId | null {
  try {
    const value = sessionStorage.getItem(STORAGE_KEY)
    return LOOKS.some((l) => l.id === value) ? (value as LookId) : null
  } catch {
    return null
  }
}

export function writeLook(look: LookId | null) {
  try {
    if (look) sessionStorage.setItem(STORAGE_KEY, look)
    else sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // Private mode without storage: the look lasts until the next page load.
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: look }))
}

export function onLookChange(listener: (look: LookId | null) => void) {
  const handler = (e: Event) => listener((e as CustomEvent<LookId | null>).detail)
  window.addEventListener(CHANGE_EVENT, handler)
  return () => window.removeEventListener(CHANGE_EVENT, handler)
}

const RATIOS: [number, number][] = [
  [1, 1], [4, 5], [5, 4], [3, 4], [4, 3], [2, 3], [3, 2], [9, 16], [16, 9], [21, 9],
]

/** The nearest common ratio, like "4:5", or the plain number when none is within 3%. */
export function describeRatio(width: number, height: number): string {
  const r = width / height
  for (const [a, b] of RATIOS) {
    if (Math.abs(r / (a / b) - 1) < 0.03) return `${a}:${b}`
  }
  return r >= 1 ? `${r.toFixed(2)}:1` : `1:${(1 / r).toFixed(2)}`
}

/** What a photo frame label says: its shape, its size on screen and the photo width it needs on a sharp screen. */
export function frameLabel(width: number, height: number): string {
  const w = Math.round(width)
  const h = Math.round(height)
  const needs = Math.ceil((Math.max(w, h) * 2) / 100) * 100
  return `${describeRatio(w, h)} · ${w}×${h}\nneeds ≥ ${needs} px`
}
