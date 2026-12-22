import { describe, it, expect } from 'vitest'
import { flattenEdges, formatMoney } from './types'
import type { ShopifyMoney } from './types'

describe('flattenEdges', () => {
  it('unwraps edges/node structure', () => {
    const connection = {
      edges: [
        { node: { id: '1', name: 'A' } },
        { node: { id: '2', name: 'B' } },
      ],
    }
    const result = flattenEdges(connection)
    expect(result).toEqual([
      { id: '1', name: 'A' },
      { id: '2', name: 'B' },
    ])
  })
})

describe('formatMoney', () => {
  it('formats CAD with the plain dollar sign', () => {
    const money: ShopifyMoney = { amount: '89.00', currencyCode: 'CAD' }
    expect(formatMoney(money)).toBe('$89.00')
  })

  it('marks USD as US dollars', () => {
    const money: ShopifyMoney = { amount: '125.5', currencyCode: 'USD' }
    expect(formatMoney(money)).toBe('US$125.50')
  })

  it('groups thousands with a comma', () => {
    const money: ShopifyMoney = { amount: '1250.00', currencyCode: 'CAD' }
    expect(formatMoney(money)).toBe('$1,250.00')
  })
})
