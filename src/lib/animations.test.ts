import { describe, it, expect } from 'vitest'
import { staggerItem, pageTransition } from './animations'

describe('staggerItem', () => {
  it('delays each item by 0.15s per index', () => {
    expect(staggerItem.visible(0).transition.delay).toBe(0)
    expect(staggerItem.visible(1).transition.delay).toBeCloseTo(0.15)
    expect(staggerItem.visible(3).transition.delay).toBeCloseTo(0.45)
  })
})

describe('pageTransition', () => {
  // AnimatePresence mode="wait" holds the next page until the exit ends, so a slow exit feels like loading.
  it('keeps the page-exit fade at 0.2s or less', () => {
    expect(pageTransition.exit.transition.duration).toBeLessThanOrEqual(0.2)
  })
})
