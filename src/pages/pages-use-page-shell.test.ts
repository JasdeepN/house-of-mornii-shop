// Every page in src/pages must sit inside the shared v1 page frame, so a new page gets the
// right width, gutters, breadcrumb, title size and bottom spacing without anyone copying them.
// See docs/05-styling-system.md ("Page frame") before adding a page.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const PAGES_DIR = join(__dirname)

/** Pages that lay out their own full-width bands. Each still uses the shared Container. */
const OWN_LAYOUT: Record<string, string> = {
  'HomePage.tsx': 'full-width home bands (hero, strips) built from components/home',
  'ProductPage.tsx': 'two-column product layout; its error states still use PageShell',
  'HealthPage.tsx': 'internal diagnostics page, development builds only',
}

/** Own-layout pages outside the Shopper-facing frame: no Container and no retired-styles check. */
const INTERNAL_PAGES = new Set(['HealthPage.tsx'])

/** Styles from the old design that must not come back into pages. */
const RETIRED = [
  { pattern: /\bcontainer mx-auto\b/, use: 'PageShell or Container from @/components/layout/PageShell' },
  { pattern: /OrnamentalBorder|BaroqueCard/, use: 'panelClass from @/components/layout/styles' },
  { pattern: /glass-panel|golden-glow/, use: 'panelClass from @/components/layout/styles' },
  { pattern: /tracking-widest/, use: 'sentence case text; the v1 design has no all-caps labels' },
  { pattern: /bg-accent text-accent-foreground/, use: 'primaryButtonClass from @/components/layout/styles' },
]

const pageFiles = readdirSync(PAGES_DIR).filter(
  (name) => name.endsWith('.tsx') && !name.endsWith('.test.tsx'),
)

const usesFrame = (source: string) =>
  source.includes("from '@/components/layout/PageShell'") ||
  source.includes("from '@/components/ProductListingLayout'")

describe('pages use the shared v1 page frame', () => {
  it('finds the pages', () => {
    expect(pageFiles.length).toBeGreaterThan(5)
  })

  for (const name of pageFiles) {
    const source = readFileSync(join(PAGES_DIR, name), 'utf8')

    if (name in OWN_LAYOUT) {
      if (!INTERNAL_PAGES.has(name)) {
        it(`${name} has its own layout (${OWN_LAYOUT[name]}) but still uses the shared Container`, () => {
          expect(source, `${name} should still use the shared Container or PageShell`).toMatch(
            /from '@\/components\/(layout\/PageShell|home\/)/,
          )
        })
      }
    } else {
      it(`${name} renders inside PageShell`, () => {
        expect(
          usesFrame(source),
          `${name} must render inside <PageShell> from @/components/layout/PageShell (or ProductListingLayout for product grids)`,
        ).toBe(true)
      })
    }

    if (INTERNAL_PAGES.has(name)) continue

    it(`${name} uses no retired styles`, () => {
      for (const { pattern, use } of RETIRED) {
        expect(pattern.test(source), `${name} matches ${pattern}; use ${use}`).toBe(false)
      }
    })
  }
})
