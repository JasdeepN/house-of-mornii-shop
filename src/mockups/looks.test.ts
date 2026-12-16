import { afterEach, describe, expect, it } from 'vitest'
import { describeRatio, frameLabel, livePathFor, lookForVersion, onLookChange, readLook, writeLook } from './looks'

describe('mockup looks', () => {
  afterEach(() => sessionStorage.clear())

  it('maps /v1–/v3 to the three looks', () => {
    expect(lookForVersion('v1')).toBe('peacock')
    expect(lookForVersion('v2')).toBe('clarity')
    expect(lookForVersion('v3')).toBe('fullbleed')
    expect(lookForVersion('v4')).toBeNull()
  })

  it('opens the same page on the live design', () => {
    expect(livePathFor('/v1')).toBe('/')
    expect(livePathFor('/v2/products/noor-set')).toBe('/products/noor-set')
    expect(livePathFor('/v10')).toBe('/v10')
  })

  it('remembers the look for the tab and tells listeners', () => {
    const seen: (string | null)[] = []
    const stop = onLookChange((l) => seen.push(l))
    writeLook('clarity')
    expect(readLook()).toBe('clarity')
    writeLook(null)
    expect(readLook()).toBeNull()
    stop()
    expect(seen).toEqual(['clarity', null])
  })

  it('ignores a stored value that is not a look', () => {
    sessionStorage.setItem('mornii-mockup-look', 'neon')
    expect(readLook()).toBeNull()
  })

  it('names frame shapes', () => {
    expect(describeRatio(300, 375)).toBe('4:5')
    expect(describeRatio(500, 500)).toBe('1:1')
    expect(describeRatio(1008, 640)).toBe('1.57:1')
    expect(frameLabel(304, 380)).toBe('4:5 · 304×380\nneeds ≥ 800 px')
  })
})
