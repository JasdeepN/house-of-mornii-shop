import { describe, expect, it } from 'vitest'
import { checkPhoto, findSubject, sharpness, type Pixels } from './photoCheck'

/** A light cream backdrop with a dark square "piece" in the given box (fractions of the size). */
function photo(size: number, box = { l: 0.2, t: 0.2, r: 0.8, b: 0.8 }, checker = true): Pixels {
  const data = new Uint8ClampedArray(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4
      const inside = x >= box.l * size && x < box.r * size && y >= box.t * size && y < box.b * size
      // The piece has fine detail (a checkerboard) so it reads as sharp
      const v = inside ? (checker && (x + y) % 2 ? 40 : 120) : 238
      data[i] = inside ? v : 240
      data[i + 1] = inside ? v : 232
      data[i + 2] = inside ? v : 214
      data[i + 3] = 255
    }
  }
  return { width: size, height: size, data }
}

const file = (over: Partial<Parameters<typeof checkPhoto>[0]> = {}) => ({
  name: 'noor.jpg',
  type: 'image/jpeg',
  bytes: 1_500_000,
  width: 2048,
  height: 2048,
  ...over,
})

const verdicts = (r: ReturnType<typeof checkPhoto>) => Object.fromEntries(r.checks.map((c) => [c.id, c.verdict]))

describe('photo checker', () => {
  it('passes a square, sharp, centred photo on a plain light backdrop', () => {
    const r = checkPhoto(file(), photo(200))
    expect(verdicts(r)).toEqual({ type: 'pass', size: 'pass', shape: 'pass', background: 'pass', framing: 'pass', sharpness: 'pass', exposure: 'pass' })
    expect(r.overall).toBe('pass')
  })

  it('finds where the piece sits', () => {
    const s = findSubject(photo(100), { r: 240, g: 232, b: 214 })
    expect(s).toEqual({ left: 0.2, top: 0.2, right: 0.8, bottom: 0.8 })
  })

  it('fails RAW files, small photos and pieces cut off at the edge', () => {
    expect(verdicts(checkPhoto(file({ name: 'IMG_1.CR3', type: '' }), photo(200))).type).toBe('fail')
    expect(verdicts(checkPhoto(file({ width: 900, height: 900 }), photo(200))).size).toBe('fail')
    expect(verdicts(checkPhoto(file(), photo(200, { l: 0, t: 0.2, r: 0.7, b: 0.8 }))).framing).toBe('fail')
  })

  it('warns about wide photos, small pieces and Shopify-size limits', () => {
    expect(verdicts(checkPhoto(file({ width: 3000, height: 2000 }), photo(200))).shape).toBe('fail')
    expect(verdicts(checkPhoto(file({ width: 2048, height: 1900 }), photo(200))).shape).toBe('warn')
    expect(verdicts(checkPhoto(file(), photo(200, { l: 0.4, t: 0.4, r: 0.6, b: 0.6 }))).framing).toBe('warn')
    expect(verdicts(checkPhoto(file({ width: 6000, height: 6000 }), photo(200))).size).toBe('fail')
  })

  it('reads a flat piece as soft', () => {
    expect(sharpness(photo(200, undefined, false))).toBeLessThan(15)
    expect(verdicts(checkPhoto(file(), photo(200, undefined, false))).sharpness).toBe('fail')
  })
})
