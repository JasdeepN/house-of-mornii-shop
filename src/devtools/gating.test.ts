// The dev store banner must never reach production. These guard the three places that keep it out.
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { checkBundle, filesWithMarker } from './bundle-check'
import { DEV_STORE_MARKER } from './marker'

const repo = resolve(__dirname, '../..')
const read = (path: string) => readFileSync(join(repo, path), 'utf8')

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return sourceFiles(path)
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : []
  })
}

describe('dev store banner gating', () => {
  it('the deploy sets VITE_DEV_STORE to "true" on dev and to empty on main', () => {
    expect(read('.github/workflows/deploy-site.yml')).toContain(
      "VITE_DEV_STORE: ${{ github.ref_name == 'dev' && 'true' || '' }}",
    )
  })

  it('the deploy checks every build: banner present on dev, absent on main', () => {
    expect(read('.github/workflows/deploy-site.yml')).toContain(
      "npx tsx scripts/check-dev-store-bundle.ts dist ${{ github.ref_name == 'dev' && 'present' || 'absent' }}",
    )
  })

  it('App.tsx loads the banner only behind the build-time flag', () => {
    const app = read('src/App.tsx')
    expect(app).toContain("const DEV_STORE = import.meta.env.DEV || import.meta.env.VITE_DEV_STORE === 'true'")
    expect(app).toMatch(/const DevStoreBanner = DEV_STORE\s*\?\s*lazy\(\(\) => import\('@\/devtools\/DevStoreBanner'\)/)
  })

  it('nothing else imports src/devtools, so no other path can pull it into the bundle', () => {
    const src = join(repo, 'src')
    const importers = sourceFiles(src)
      .filter((f) => !f.startsWith(join(src, 'devtools')))
      .filter((f) => /['"]@\/devtools|['"]\.\.?\/(\.\.\/)*devtools/.test(readFileSync(f, 'utf8')))
      .map((f) => relative(repo, f))
    expect(importers).toEqual(['src/App.tsx'])
  })

  it('only the dev store banner turns the ghost placeholders on', () => {
    const callers = sourceFiles(join(repo, 'src'))
      .filter((f) => /setGhostRenderer\(/.test(readFileSync(f, 'utf8')))
      .map((f) => relative(repo, f))
    expect(callers).toEqual(['src/devtools/DevStoreBanner.tsx', 'src/lib/dev-ghosts.ts'])
  })

  it('only the banner writes the marker the bundle check looks for', () => {
    const writers = sourceFiles(join(repo, 'src'))
      .filter((f) => readFileSync(f, 'utf8').includes(DEV_STORE_MARKER))
      .map((f) => relative(repo, f))
    expect(writers).toEqual(['src/devtools/marker.ts'])
  })
})

describe('checkBundle', () => {
  const dist = (files: Record<string, string>) => {
    const dir = mkdtempSync(join(tmpdir(), 'dist-'))
    for (const [name, text] of Object.entries(files)) {
      mkdirSync(join(dir, name, '..'), { recursive: true })
      writeFileSync(join(dir, name), text)
    }
    return dir
  }

  it('passes a production build without the banner and fails one with it', () => {
    const clean = dist({ 'index.html': '<div id="root">', 'assets/index-abc.js': 'console.log(1)' })
    expect(checkBundle(clean, false)).toBeNull()
    const leaked = dist({ 'index.html': '', 'assets/DevStoreBanner-x.js': `e("aside",{"${DEV_STORE_MARKER}":""})` })
    expect(filesWithMarker(leaked)).toEqual(['assets/DevStoreBanner-x.js'])
    expect(checkBundle(leaked, false)).toMatch(/must not ship.*DevStoreBanner-x\.js/)
  })

  it('passes a dev build with the banner and fails one without it', () => {
    expect(checkBundle(dist({ 'assets/a.js': DEV_STORE_MARKER }), true)).toBeNull()
    expect(checkBundle(dist({ 'assets/a.js': 'x' }), true)).toMatch(/missing/)
  })

  it('ignores files that are not code, such as images', () => {
    expect(filesWithMarker(dist({ 'assets/logo.svg.map': DEV_STORE_MARKER, 'robots.txt': DEV_STORE_MARKER }))).toEqual([])
  })
})
