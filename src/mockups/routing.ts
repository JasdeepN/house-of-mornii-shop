/**
 * Design mockups on /v1, /v2, /v3 (throwaway, for the stakeholder's live review).
 *
 * They exist only in development builds and in builds made with VITE_MOCKUPS=true
 * (the `dev` deploy). Production builds leave the mockup code out, because the
 * lazy imports in App.tsx sit behind this constant.
 */
export const MOCKUPS_ENABLED: boolean = import.meta.env.DEV || import.meta.env.VITE_MOCKUPS === 'true'

export const MOCKUP_VERSIONS = ['v1', 'v2', 'v3'] as const
export type MockupVersion = (typeof MOCKUP_VERSIONS)[number]

/** The mockup version a path belongs to (`/v2/products/x` is v2), or null for every other path. */
export function mockupVersionOf(pathname: string): MockupVersion | null {
  const first = pathname.split('/')[1] ?? ''
  return (MOCKUP_VERSIONS as readonly string[]).includes(first) ? (first as MockupVersion) : null
}

/** The same page in another version: `/v1/products/x` becomes `/v3/products/x`. */
export function switchMockupVersion(pathname: string, to: MockupVersion): string {
  const from = mockupVersionOf(pathname)
  if (!from) return `/${to}`
  return `/${to}${pathname.slice(from.length + 1)}`
}

/** The live page a mockup page stands in for: `/v2/products/x` is `/products/x`, `/v2` is `/`. */
export function livePathOf(pathname: string): string {
  const from = mockupVersionOf(pathname)
  if (!from) return pathname
  return pathname.slice(from.length + 1) || '/'
}
