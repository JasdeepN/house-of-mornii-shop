import { describe, it, expect } from 'vitest'
import { cn } from './utils'

describe('cn', () => {
  it('applies conditional classes and lets the later conflicting Tailwind class win', () => {
    // clsx drops `hidden` and keeps `px-4`; tailwind-merge then removes the earlier `px-2`.
    expect(cn('text-sm px-2', { hidden: false, 'px-4': true })).toBe('text-sm px-4')
  })
})
