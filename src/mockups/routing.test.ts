import { describe, it, expect } from 'vitest'
import { mockupVersionOf, switchMockupVersion, livePathOf } from './routing'

describe('mockup routing', () => {
  it('finds the version from the first path segment only', () => {
    expect(mockupVersionOf('/v1')).toBe('v1')
    expect(mockupVersionOf('/v2/products/pearl-drop')).toBe('v2')
    expect(mockupVersionOf('/v3/')).toBe('v3')
    expect(mockupVersionOf('/')).toBeNull()
    expect(mockupVersionOf('/shop')).toBeNull()
    expect(mockupVersionOf('/v4')).toBeNull()
    expect(mockupVersionOf('/v10')).toBeNull()
    expect(mockupVersionOf('/products/v1')).toBeNull()
  })

  it('switches version and keeps the rest of the path', () => {
    expect(switchMockupVersion('/v1/products/pearl-drop', 'v3')).toBe('/v3/products/pearl-drop')
    expect(switchMockupVersion('/v2', 'v1')).toBe('/v1')
    expect(switchMockupVersion('/shop', 'v2')).toBe('/v2')
  })

  it('maps a mockup page to the live page it stands in for', () => {
    expect(livePathOf('/v2/products/pearl-drop')).toBe('/products/pearl-drop')
    expect(livePathOf('/v2')).toBe('/')
    expect(livePathOf('/about')).toBe('/about')
  })
})
