// Proves from a build's output whether the dev store banner is in it: scripts/check-dev-store-bundle.ts
// runs this after the Build step of deploy-site.yml. Production must not contain it; dev must.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { DEV_STORE_MARKER } from './marker'

export { DEV_STORE_MARKER }

const TEXT_FILE = /\.(js|mjs|css|html)$/

/** Files under `dir` (a build's dist folder) that contain the marker, as paths relative to `dir`. */
export function filesWithMarker(dir: string, marker: string = DEV_STORE_MARKER): string[] {
  const found: string[] = []
  const walk = (d: string) => {
    for (const name of readdirSync(d)) {
      const path = join(d, name)
      if (statSync(path).isDirectory()) walk(path)
      else if (TEXT_FILE.test(name) && readFileSync(path, 'utf8').includes(marker)) found.push(relative(dir, path))
    }
  }
  walk(dir)
  return found.sort()
}

/** An error message when the build doesn't match what the branch expects, otherwise null. */
export function checkBundle(dir: string, expectBanner: boolean): string | null {
  const files = filesWithMarker(dir)
  if (expectBanner && !files.length) return `The dev store banner is missing from ${dir}; is VITE_DEV_STORE set to "true"?`
  if (!expectBanner && files.length) return `The dev store banner must not ship, but ${dir} contains it in: ${files.join(', ')}`
  return null
}
