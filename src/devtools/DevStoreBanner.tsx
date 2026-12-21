import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { cn } from '@/lib/utils'
import { DEV_STORE_MARKER } from './marker'
import { KIND_LABEL } from './findings'
import { HIGHLIGHT_KEY, collectProblems, type Box, type Problem } from './problems'
import { setGhostRenderer } from '@/lib/dev-ghosts'
import { Ghost } from './Ghost'
import './devtools.css'

// ─── Highlights ──────────────────────────────────────────────────────────────

const ATTR = 'data-dev-problem'

function boxesFor(problems: Problem[]): Box[] {
  const seen = new Map<Element, Box>()
  for (const p of problems) {
    if (!p.el || seen.has(p.el)) continue
    const r = p.el.getBoundingClientRect()
    if (!r.width || !r.height) continue
    seen.set(p.el, {
      n: p.n,
      kind: p.kind,
      top: Math.round(r.top + window.scrollY),
      left: Math.round(r.left + window.scrollX),
      width: Math.round(r.width),
      height: Math.round(r.height),
    })
  }
  return [...seen.values()]
}

/** Outlines each flagged element (data-dev-problem, devtools.css) and reports the problems and badge places. */
function useHighlights(on: boolean): { problems: Problem[]; boxes: Box[] } {
  const client = useQueryClient()
  const { pathname } = useLocation()
  const [state, setState] = useState<{ problems: Problem[]; boxes: Box[]; key: string }>({ problems: [], boxes: [], key: '' })

  const refresh = useCallback(() => {
    const problems = collectProblems(client, pathname)
    const boxes = boxesFor(problems)
    document.querySelectorAll(`[${ATTR}]`).forEach((el) => el.removeAttribute(ATTR))
    for (const p of [...problems].reverse()) p.el?.setAttribute(ATTR, p.kind)
    const key = JSON.stringify([problems.map((p) => [p.n, p.kind, p.text, p.where]), boxes])
    setState((prev) => (prev.key === key ? prev : { problems, boxes, key }))
  }, [client, pathname])

  useEffect(() => {
    if (!on) {
      document.querySelectorAll(`[${ATTR}]`).forEach((el) => el.removeAttribute(ATTR))
      setState({ problems: [], boxes: [], key: '' })
      return
    }
    let frame = 0
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(() => {
        frame = 0
        refresh()
      })
    }
    schedule()
    const own = (n: Node) => !!(n instanceof Element ? n : n.parentElement)?.closest(`[${DEV_STORE_MARKER}], [data-dev-panel], [data-dev-badges]`)
    const mutations = new MutationObserver((records) => {
      if (records.some((r) => !own(r.target))) schedule()
    })
    mutations.observe(document.body, { childList: true, subtree: true, characterData: true })
    const sizes = new ResizeObserver(schedule)
    sizes.observe(document.body)
    const unsubscribe = client.getQueryCache().subscribe(schedule)
    window.addEventListener('resize', schedule)
    window.addEventListener('scroll', schedule, { passive: true })
    document.addEventListener('load', schedule, true)
    document.addEventListener('error', schedule, true)
    return () => {
      cancelAnimationFrame(frame)
      mutations.disconnect()
      sizes.disconnect()
      unsubscribe()
      window.removeEventListener('resize', schedule)
      window.removeEventListener('scroll', schedule)
      document.removeEventListener('load', schedule, true)
      document.removeEventListener('error', schedule, true)
      document.querySelectorAll(`[${ATTR}]`).forEach((el) => el.removeAttribute(ATTR))
    }
  }, [on, refresh, client])

  return state
}

function readOn(): boolean {
  try {
    return localStorage.getItem(HIGHLIGHT_KEY) === '1'
  } catch {
    return false
  }
}

function writeOn(on: boolean) {
  try {
    if (on) localStorage.setItem(HIGHLIGHT_KEY, '1')
    else localStorage.removeItem(HIGHLIGHT_KEY)
  } catch {
    // Private mode: the switch just won't survive a reload.
  }
}

// ─── Banner ──────────────────────────────────────────────────────────────────

const control =
  'inline-flex min-h-11 min-w-11 items-center justify-center rounded-full px-4 text-sm font-bold no-underline'

/**
 * The dev store's banner, pinned above everything. It says this is the dev store, and its button
 * outlines what to fix on the page, with a numbered list beside the outlines.
 * Only bundled into dev builds: App.tsx imports it behind VITE_DEV_STORE (set by the dev deploy only).
 */
export function DevStoreBanner() {
  const [on, setOn] = useState(readOn)
  const [listOpen, setListOpen] = useState(true)
  const ref = useRef<HTMLElement>(null)
  const { problems, boxes } = useHighlights(on)

  // Ghost placeholders for missing Shopify data show on the page while the banner is mounted.
  useEffect(() => {
    setGhostRenderer(Ghost)
    return () => setGhostRenderer(null)
  }, [])

  // The header's teal bar sticks just under the banner.
  useLayoutEffect(() => {
    const el = ref.current
    const root = document.documentElement
    if (!el) return
    const publish = () => root.style.setProperty('--dev-banner-h', `${Math.round(el.getBoundingClientRect().height)}px`)
    publish()
    const sizes = new ResizeObserver(publish)
    sizes.observe(el)
    return () => {
      sizes.disconnect()
      root.style.removeProperty('--dev-banner-h')
    }
  }, [])

  const toggle = () => {
    writeOn(!on)
    setOn(!on)
  }

  const show = (p: Problem) => {
    if (!p.el) return
    p.el.scrollIntoView({ block: 'center', behavior: 'smooth' })
    p.el.setAttribute('data-dev-flash', '')
    window.setTimeout(() => p.el?.removeAttribute('data-dev-flash'), 1600)
  }

  return (
    <>
      <aside
        ref={ref}
        {...{ [DEV_STORE_MARKER]: '' }}
        aria-label="Dev store"
        className="dev-store-banner sticky top-0 z-[60]"
      >
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-x-4 gap-y-1 px-4 py-1 lg:px-16">
          <p className="text-sm">
            <strong className="font-bold">Dev store.</strong>
            <span className="hidden sm:inline"> This is the test site, not the live shop.</span>
          </p>
          <button type="button" aria-pressed={on} onClick={toggle} className={cn(control, 'dev-store-button')}>
            {on ? `Hide problems (${problems.length})` : 'Highlight problems'}
          </button>
        </div>
      </aside>

      {on && (
        <>
          <div data-dev-badges="" aria-hidden="true" className="dev-badges">
            {boxes.map((b) => (
              <span key={b.n} data-kind={b.kind} className="dev-badge" style={{ top: b.top, left: b.left }}>
                {b.n}
              </span>
            ))}
          </div>
          <aside data-dev-panel="" aria-label="Problems on this page" className="dev-panel">
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2">
              <h2 className="text-sm font-bold">
                {problems.length ? `${problems.length} to fix on this page` : 'Nothing to fix on this page'}
              </h2>
              <div className="flex">
                <button
                  type="button"
                  aria-expanded={listOpen}
                  onClick={() => setListOpen(!listOpen)}
                  className={cn(control, 'px-3 font-normal hover:bg-muted')}
                >
                  {listOpen ? 'Hide list' : 'Show list'}
                </button>
                <button type="button" onClick={toggle} className={cn(control, 'px-3 font-normal hover:bg-muted')}>
                  Close
                </button>
              </div>
            </div>
            <ol className="dev-panel-list" hidden={!listOpen}>
              {problems.map((p) => (
                <li key={p.n}>
                  <button type="button" onClick={() => show(p)} disabled={!p.el} className="dev-panel-item">
                    <span data-kind={p.kind} className="dev-badge dev-badge--inline" aria-hidden="true">
                      {p.n}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs uppercase tracking-[0.08em] text-muted-foreground">
                        {KIND_LABEL[p.kind]} · {p.where}
                      </span>
                      <span className="block break-words">{p.text}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
            <p hidden={!listOpen} className="border-t border-border px-4 py-2 text-xs text-muted-foreground">
              Red: missing or wrong in Shopify. Amber: sample words that the site shows until real details exist.
            </p>
          </aside>
        </>
      )}
    </>
  )
}
