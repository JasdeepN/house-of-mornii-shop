/**
 * The photo checker's tests, run in the browser on a shrunken copy of the photo.
 * Pure functions on RGBA pixels, so they can be unit tested without a canvas.
 * Thresholds are a rough guide for product photos on the shop's cream panels, not a standard.
 */

export interface Pixels {
  width: number
  height: number
  data: Uint8ClampedArray
}

export interface PhotoFile {
  name: string
  type: string
  bytes: number
  /** The photo's real size, before it was shrunk for checking. */
  width: number
  height: number
}

export type Verdict = 'pass' | 'warn' | 'fail'

export interface Check {
  id: string
  label: string
  verdict: Verdict
  detail: string
}

export interface Subject {
  /** The piece's box, as fractions of the photo's width and height. */
  left: number
  top: number
  right: number
  bottom: number
}

export interface PhotoReport {
  overall: Verdict
  checks: Check[]
  subject: Subject | null
}

/** Shopify's limits for product images. */
export const SHOPIFY_MAX_SIDE = 5000
export const SHOPIFY_MAX_BYTES = 20 * 1024 * 1024
/** The size the shop asks for: square, 2048 px, so zoom stays sharp. */
export const IDEAL_SIDE = 2048

const RAW_EXTENSIONS = /\.(cr2|cr3|nef|arw|dng|raf|orf|rw2|pef|srw)$/i

const luminance = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b

/** The average colour and how much the brightness varies along the photo's outer edge. */
export function edgeStats(px: Pixels) {
  const band = Math.max(2, Math.round(Math.min(px.width, px.height) * 0.03))
  let n = 0
  let r = 0
  let g = 0
  let b = 0
  let sumL = 0
  let sumL2 = 0
  for (let y = 0; y < px.height; y++) {
    for (let x = 0; x < px.width; x++) {
      if (x >= band && x < px.width - band && y >= band && y < px.height - band) continue
      const i = (y * px.width + x) * 4
      const l = luminance(px.data[i], px.data[i + 1], px.data[i + 2])
      r += px.data[i]
      g += px.data[i + 1]
      b += px.data[i + 2]
      sumL += l
      sumL2 += l * l
      n++
    }
  }
  const meanL = sumL / n
  return { r: r / n, g: g / n, b: b / n, lightness: meanL, spread: Math.sqrt(Math.max(0, sumL2 / n - meanL * meanL)) }
}

/** The box around everything that differs clearly from the background colour. */
export function findSubject(px: Pixels, bg: { r: number; g: number; b: number }): Subject | null {
  const threshold = 38
  let minX = px.width
  let minY = px.height
  let maxX = -1
  let maxY = -1
  let count = 0
  for (let y = 0; y < px.height; y++) {
    for (let x = 0; x < px.width; x++) {
      const i = (y * px.width + x) * 4
      const d = Math.hypot(px.data[i] - bg.r, px.data[i + 1] - bg.g, px.data[i + 2] - bg.b)
      if (d > threshold) {
        count++
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }
  // Ignore specks: the piece should be at least 0.5% of the photo
  if (maxX < 0 || count < px.width * px.height * 0.005) return null
  return { left: minX / px.width, top: minY / px.height, right: (maxX + 1) / px.width, bottom: (maxY + 1) / px.height }
}

/** Variance of the Laplacian over the middle of the photo: low means soft or blurred. */
export function sharpness(px: Pixels): number {
  const x0 = Math.floor(px.width * 0.25)
  const x1 = Math.ceil(px.width * 0.75)
  const y0 = Math.floor(px.height * 0.25)
  const y1 = Math.ceil(px.height * 0.75)
  const lum = (x: number, y: number) => {
    const i = (y * px.width + x) * 4
    return luminance(px.data[i], px.data[i + 1], px.data[i + 2])
  }
  let n = 0
  let sum = 0
  let sum2 = 0
  for (let y = Math.max(1, y0); y < Math.min(px.height - 1, y1); y++) {
    for (let x = Math.max(1, x0); x < Math.min(px.width - 1, x1); x++) {
      const v = lum(x - 1, y) + lum(x + 1, y) + lum(x, y - 1) + lum(x, y + 1) - 4 * lum(x, y)
      sum += v
      sum2 += v * v
      n++
    }
  }
  if (!n) return 0
  const mean = sum / n
  return sum2 / n - mean * mean
}

/** Share of the piece's own pixels (those unlike the backdrop) that are pure white or pure black. */
export function clipping(px: Pixels, bg: { r: number; g: number; b: number }) {
  let bright = 0
  let dark = 0
  let n = 0
  for (let i = 0; i < px.data.length; i += 4) {
    const r = px.data[i]
    const g = px.data[i + 1]
    const b = px.data[i + 2]
    if (Math.hypot(r - bg.r, g - bg.g, b - bg.b) <= 38) continue
    n++
    const l = luminance(r, g, b)
    if (l >= 252) bright++
    else if (l <= 4) dark++
  }
  return n ? { bright: bright / n, dark: dark / n } : { bright: 0, dark: 0 }
}

const pct = (x: number) => `${Math.round(x * 100)}%`

export function checkPhoto(file: PhotoFile, px: Pixels): PhotoReport {
  const checks: Check[] = []
  const long = Math.max(file.width, file.height)
  const short = Math.min(file.width, file.height)

  // File type
  if (RAW_EXTENSIONS.test(file.name)) {
    checks.push({ id: 'type', label: 'File type', verdict: 'fail', detail: 'This is a camera RAW file. Edit it, then export a JPEG; Shopify does not take RAW.' })
  } else if (/jpe?g|png|webp/.test(file.type)) {
    checks.push({ id: 'type', label: 'File type', verdict: 'pass', detail: `${file.type.replace('image/', '').toUpperCase()} works in Shopify.` })
  } else {
    checks.push({ id: 'type', label: 'File type', verdict: 'warn', detail: `${file.type || 'This type'} may work, but JPEG at about 90% quality is the safe choice.` })
  }

  // Size in pixels and bytes
  if (long > SHOPIFY_MAX_SIDE || file.bytes > SHOPIFY_MAX_BYTES) {
    checks.push({ id: 'size', label: 'Size', verdict: 'fail', detail: `${file.width}×${file.height}, ${(file.bytes / 1048576).toFixed(1)} MB is over Shopify's limit of 5000×5000 and 20 MB. Export it at 2048×2048.` })
  } else if (short >= IDEAL_SIDE) {
    checks.push({ id: 'size', label: 'Size', verdict: 'pass', detail: `${file.width}×${file.height} is big enough for zoom on the product page.` })
  } else if (short >= 1200) {
    checks.push({ id: 'size', label: 'Size', verdict: 'warn', detail: `${file.width}×${file.height} is fine for cards, but soft when zoomed. 2048×2048 is better.` })
  } else {
    checks.push({ id: 'size', label: 'Size', verdict: 'fail', detail: `${file.width}×${file.height} is too small; it will look blurry on sharp screens. Export at 2048×2048.` })
  }

  // Shape: the cards and gallery are square
  const ratio = file.width / file.height
  if (Math.abs(ratio - 1) <= 0.02) {
    checks.push({ id: 'shape', label: 'Shape', verdict: 'pass', detail: 'Square, like the product cards and gallery.' })
  } else {
    const lost = 1 - short / long
    checks.push({
      id: 'shape',
      label: 'Shape',
      verdict: lost > 0.25 ? 'fail' : 'warn',
      detail: `Not square. With full photos, the cards cut off ${pct(lost)} of the ${ratio > 1 ? 'width' : 'height'}; with framed photos the piece shows smaller than the others.`,
    })
  }

  // Background
  const edge = edgeStats(px)
  if (edge.spread > 28) {
    checks.push({ id: 'background', label: 'Background', verdict: 'warn', detail: 'The edges are busy or uneven. A plain, even backdrop makes the pieces match each other.' })
  } else if (edge.lightness < 150) {
    checks.push({ id: 'background', label: 'Background', verdict: 'warn', detail: 'The backdrop is dark. The other photos sit on light backdrops, so this one will stand out.' })
  } else {
    checks.push({
      id: 'background',
      label: 'Background',
      verdict: 'pass',
      detail:
        edge.lightness >= 245
          ? 'Plain and even. Pure white shows as a white square on the cream panels when photos are framed, so a light cream backdrop blends in better.'
          : 'Plain, even and light, so it sits well on the cream panels.',
    })
  }

  // How much of the frame the piece takes up, and whether it is centred
  const subject = findSubject(px, edge)
  if (!subject) {
    checks.push({ id: 'framing', label: 'Framing', verdict: 'warn', detail: "I couldn't tell the piece from the backdrop, so I couldn't check its framing." })
  } else {
    const w = subject.right - subject.left
    const h = subject.bottom - subject.top
    const fill = Math.max(w, h)
    const cx = (subject.left + subject.right) / 2
    const cy = (subject.top + subject.bottom) / 2
    const offCentre = Math.max(Math.abs(cx - 0.5), Math.abs(cy - 0.5))
    const touches = subject.left < 0.01 || subject.top < 0.01 || subject.right > 0.99 || subject.bottom > 0.99
    if (touches) {
      checks.push({ id: 'framing', label: 'Framing', verdict: 'fail', detail: 'The piece runs off the edge. Leave some backdrop all round so nothing is cut off.' })
    } else if (fill < 0.5) {
      checks.push({ id: 'framing', label: 'Framing', verdict: 'warn', detail: `The piece takes up ${pct(fill)} of the frame. Aim for 60–80% so every piece shows at a similar size.` })
    } else if (fill > 0.88) {
      checks.push({ id: 'framing', label: 'Framing', verdict: 'warn', detail: `The piece takes up ${pct(fill)} of the frame. Aim for 60–80%, so a square crop doesn't clip it.` })
    } else if (offCentre > 0.08) {
      checks.push({ id: 'framing', label: 'Framing', verdict: 'warn', detail: `The piece takes up ${pct(fill)} of the frame but sits off centre. Centre it so crops stay even.` })
    } else {
      checks.push({ id: 'framing', label: 'Framing', verdict: 'pass', detail: `The piece takes up ${pct(fill)} of the frame and is centred.` })
    }
  }

  // Sharpness (on the shrunken copy, so it reflects how it looks on the site)
  const sharp = sharpness(px)
  if (sharp < 15) {
    checks.push({ id: 'sharpness', label: 'Sharpness', verdict: 'fail', detail: 'Looks soft or out of focus.' })
  } else if (sharp < 45) {
    checks.push({ id: 'sharpness', label: 'Sharpness', verdict: 'warn', detail: 'A little soft. Check the focus on the stones and metalwork.' })
  } else {
    checks.push({ id: 'sharpness', label: 'Sharpness', verdict: 'pass', detail: 'In focus.' })
  }

  // Exposure: blown highlights lose the shine on metal and stones
  const clip = clipping(px, edge)
  if (clip.bright > 0.06) {
    checks.push({ id: 'exposure', label: 'Exposure', verdict: 'warn', detail: `${pct(clip.bright)} of the piece is pure white, so some shine and stone detail is lost. Lower the highlights a little.` })
  } else if (clip.dark > 0.06) {
    checks.push({ id: 'exposure', label: 'Exposure', verdict: 'warn', detail: `${pct(clip.dark)} of the piece is pure black. Lift the shadows a little.` })
  } else {
    checks.push({ id: 'exposure', label: 'Exposure', verdict: 'pass', detail: 'Highlights and shadows keep their detail.' })
  }

  const overall: Verdict = checks.some((c) => c.verdict === 'fail') ? 'fail' : checks.some((c) => c.verdict === 'warn') ? 'warn' : 'pass'
  return { overall, checks, subject }
}
