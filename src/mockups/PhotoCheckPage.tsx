import { useEffect, useRef, useState, type CSSProperties, type DragEvent } from 'react'
import { Check as CheckIcon, AlertTriangle, X } from 'lucide-react'
import { PageShell } from '@/components/layout/PageShell'
import { panelClass, primaryButtonClass } from '@/components/layout/styles'
import { cn } from '@/lib/utils'
import { checkPhoto, type PhotoReport, type Verdict } from './photoCheck'

/** The checks run on a copy this size, roughly what the site shows. */
const ANALYSIS_SIDE = 800

interface Loaded {
  url: string
  name: string
  width: number
  height: number
  report: PhotoReport | null
  error?: string
}

async function analyse(file: File): Promise<Loaded> {
  const url = URL.createObjectURL(file)
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    const raw = /\.(cr2|cr3|nef|arw|dng|raf|orf|rw2|pef|srw)$/i.test(file.name)
    return {
      url,
      name: file.name,
      width: 0,
      height: 0,
      report: null,
      error: raw
        ? 'This is a camera RAW file, which browsers and Shopify can’t open. Edit it, export a JPEG, then check that.'
        : 'This browser can’t open this file. Export it as a JPEG and try again.',
    }
  }
  const scale = Math.min(1, ANALYSIS_SIDE / Math.max(bitmap.width, bitmap.height))
  const w = Math.max(1, Math.round(bitmap.width * scale))
  const h = Math.max(1, Math.round(bitmap.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('No canvas')
  ctx.drawImage(bitmap, 0, 0, w, h)
  const pixels = ctx.getImageData(0, 0, w, h)
  const report = checkPhoto(
    { name: file.name, type: file.type, bytes: file.size, width: bitmap.width, height: bitmap.height },
    { width: w, height: h, data: pixels.data },
  )
  bitmap.close()
  return { url, name: file.name, width: w / scale, height: h / scale, report }
}

const VERDICT_TEXT: Record<Verdict, string> = {
  pass: 'Ready for the shop',
  warn: 'Usable, with things worth fixing',
  fail: 'Not ready yet',
}

function VerdictMark({ verdict }: { verdict: Verdict }) {
  const common = 'size-5 shrink-0'
  if (verdict === 'pass') return <CheckIcon aria-label="Passes" className={cn(common, 'text-primary')} />
  if (verdict === 'warn') return <AlertTriangle aria-label="Worth fixing" className={cn(common, 'text-[oklch(0.5_0.12_70)]')} />
  return <X aria-label="Fails" className={cn(common, 'text-destructive')} />
}

/** The desktop hero fades the left of the photo into cream behind the headline; phones fade the bottom. */
const HERO_DESKTOP_FADE =
  'linear-gradient(90deg, var(--color-background) 0%, var(--color-background) 6%, color-mix(in oklch, var(--color-background) 75%, transparent) 23%, transparent 46%)'
const HERO_PHONE_FADE =
  'linear-gradient(0deg, var(--color-background) 0%, var(--color-background) 10%, color-mix(in oklch, var(--color-background) 70%, transparent) 26%, transparent 45%)'

const FRAMES: { name: string; note: string; ratio: string; fit: 'cover' | 'contain'; fade?: string; maxWidth?: string }[] = [
  { name: 'Product card, framed', note: 'The live design', ratio: '1 / 1', fit: 'contain' },
  { name: 'Product card, full photo', note: 'The v3 look', ratio: '1 / 1', fit: 'cover' },
  { name: 'Occasion card', note: 'Home page, 4:5', ratio: '4 / 5', fit: 'cover' },
  { name: 'Product page', note: 'Main gallery photo', ratio: '1 / 1', fit: 'cover' },
  { name: 'Home hero, desktop', note: 'The headline sits over the faded left side', ratio: '1008 / 640', fit: 'cover', fade: HERO_DESKTOP_FADE },
  { name: 'Home hero, phone', note: 'The headline sits over the faded bottom', ratio: '390 / 484', fit: 'cover', fade: HERO_PHONE_FADE, maxWidth: '240px' },
]

function FramePreview({ url, frame }: { url: string; frame: (typeof FRAMES)[number] }) {
  const style: CSSProperties = { aspectRatio: frame.ratio, maxWidth: frame.maxWidth }
  return (
    <figure className="m-0">
      <div className="relative w-full overflow-hidden bg-muted" style={style}>
        <img
          src={url}
          alt=""
          className={cn('absolute inset-0 h-full w-full', frame.fit === 'cover' ? 'object-cover' : 'object-contain p-[6%]')}
        />
        {frame.fade && <div aria-hidden="true" className="absolute inset-0" style={{ background: frame.fade }} />}
      </div>
      <figcaption className="mt-2 text-sm">
        <span className="text-foreground">{frame.name}</span>
        <span className="block text-muted-foreground">{frame.note}</span>
      </figcaption>
    </figure>
  )
}

/**
 * Dev-only tool: checks a new product photo against the shop's frames before it goes into Shopify.
 * Everything runs in the browser; the file is never uploaded.
 */
export function PhotoCheckPage() {
  const [photo, setPhoto] = useState<Loaded | null>(null)
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo.url)
  }, [photo])

  const open = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    try {
      setPhoto(await analyse(file))
    } finally {
      setBusy(false)
    }
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    void open(e.dataTransfer.files[0])
  }

  const report = photo?.report
  const subject = report?.subject

  return (
    <PageShell
      title="Photo checker"
      breadcrumb={[{ label: 'Photo checker' }]}
      lead="Check a new product photo before it goes into Shopify. The photo stays on your computer; nothing is uploaded."
    >
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(panelClass, 'flex flex-col items-start gap-4 border-dashed', dragging && 'border-primary bg-muted')}
      >
        <p className="text-foreground">Drop a photo here, or choose one. JPEG, PNG or WebP work best.</p>
        <input
          ref={input}
          id="photo-check-file"
          type="file"
          accept="image/*,.cr2,.cr3,.nef,.arw,.dng,.raf,.orf,.rw2"
          className="sr-only"
          onChange={(e) => void open(e.target.files?.[0])}
        />
        <label htmlFor="photo-check-file" className={cn(primaryButtonClass, 'cursor-pointer')}>
          {photo ? 'Check another photo' : 'Choose a photo'}
        </label>
        {busy && (
          <p role="status" className="text-sm text-muted-foreground">
            Checking the photo…
          </p>
        )}
      </div>

      {photo && (
        <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
          <section aria-labelledby="photo-check-result">
            <h2 id="photo-check-result" className="font-heading text-3xl leading-tight">
              {photo.error ? 'Couldn’t open this photo' : report && VERDICT_TEXT[report.overall]}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground [overflow-wrap:anywhere]">
              {photo.name}
              {!photo.error && ` · ${Math.round(photo.width)}×${Math.round(photo.height)} px`}
            </p>
            {photo.error && <p className="mt-4">{photo.error}</p>}
            {report && (
              <ul className="mt-6 divide-y divide-border border-y border-border">
                {report.checks.map((c) => (
                  <li key={c.id} className="flex gap-3 py-4">
                    <VerdictMark verdict={c.verdict} />
                    <div>
                      <p className="text-foreground">{c.label}</p>
                      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{c.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {report && (
              <figure className="m-0 mt-8">
                <div className="relative inline-block max-w-full bg-muted">
                  <img src={photo.url} alt="" className="block max-h-[320px] max-w-full" />
                  {subject && (
                    <div
                      aria-hidden="true"
                      className="absolute border-2 border-dashed border-[oklch(0.62_0.19_35)]"
                      style={{
                        left: `${subject.left * 100}%`,
                        top: `${subject.top * 100}%`,
                        width: `${(subject.right - subject.left) * 100}%`,
                        height: `${(subject.bottom - subject.top) * 100}%`,
                      }}
                    />
                  )}
                </div>
                <figcaption className="mt-2 text-sm text-muted-foreground">
                  {subject ? 'The dashed box is where I found the piece.' : 'I couldn’t find the piece against the backdrop.'}
                </figcaption>
              </figure>
            )}
          </section>

          {report && (
            <section aria-labelledby="photo-check-frames">
              <h2 id="photo-check-frames" className="font-heading text-3xl leading-tight">
                How it looks on the site
              </h2>
              <div className="mt-6 grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3">
                {FRAMES.slice(0, 4).map((f) => (
                  <FramePreview key={f.name} url={photo.url} frame={f} />
                ))}
              </div>
              <div className="mt-8 grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] items-start gap-5">
                {FRAMES.slice(4).map((f) => (
                  <FramePreview key={f.name} url={photo.url} frame={f} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </PageShell>
  )
}
