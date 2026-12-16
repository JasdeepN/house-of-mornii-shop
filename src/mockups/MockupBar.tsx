import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { LOOKS, frameLabel, onLookChange, readLook, writeLook, type LookId } from './looks'
import './looks.css'

/** Labels every photo frame with its shape and size while the "Full photos" look is on. */
function useFrameLabels(on: boolean) {
  useEffect(() => {
    if (!on) return
    let frame = 0
    const label = () => {
      frame = 0
      document.querySelectorAll<HTMLImageElement>('img[data-photo]').forEach((img) => {
        const box = img.parentElement
        if (!box) return
        const { width, height } = box.getBoundingClientRect()
        if (width < 48 || height < 48) return
        const text = frameLabel(width, height)
        if (box.dataset.frameSize !== text) box.dataset.frameSize = text
      })
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(label)
    }
    schedule()
    const mutations = new MutationObserver(schedule)
    mutations.observe(document.body, { childList: true, subtree: true })
    window.addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(frame)
      mutations.disconnect()
      window.removeEventListener('resize', schedule)
      document.querySelectorAll<HTMLElement>('[data-frame-size]').forEach((el) => delete el.dataset.frameSize)
    }
  }, [on])
}

/**
 * The mockup switcher above the header, shown once a look is picked at /v1–/v3 or on the photo checker.
 * It sets data-look on <html>, which looks.css reads.
 */
export function MockupBar() {
  const [look, setLook] = useState<LookId | null>(readLook)
  const { pathname } = useLocation()

  useEffect(() => onLookChange(setLook), [])
  useEffect(() => {
    const root = document.documentElement
    if (look) root.dataset.look = look
    else delete root.dataset.look
  }, [look])
  useFrameLabels(look === 'fullbleed')

  const onChecker = pathname.startsWith('/tools/photo-check')
  if (!look && !onChecker) return null

  const button = 'inline-flex min-h-11 min-w-11 items-center rounded-full px-3.5 text-sm no-underline'
  return (
    <nav aria-label="Design mockups" className="mockup-bar border-b border-border bg-card text-foreground">
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-x-2 gap-y-1 px-4 py-1.5 lg:px-16">
        <span className="mr-1 text-sm text-muted-foreground">Mockup</span>
        {LOOKS.map((l) => (
          <button
            key={l.id}
            type="button"
            aria-pressed={look === l.id}
            onClick={() => writeLook(l.id)}
            className={cn(button, look === l.id ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}
          >
            {l.version} {l.label}
          </button>
        ))}
        <button type="button" aria-pressed={!look} onClick={() => writeLook(null)} className={cn(button, !look ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}>
          Live design
        </button>
        <Link to="/tools/photo-check" className={cn(button, 'ml-auto underline underline-offset-4 hover:bg-muted')}>
          Photo checker
        </Link>
      </div>
    </nav>
  )
}
