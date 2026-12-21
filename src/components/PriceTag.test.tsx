import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { PriceTag } from './PriceTag'
import { LinePrice } from './LinePrice'
import type { ShopifyCartLine } from '@/lib/shopify'

const cad = (amount: string) => ({ amount, currencyCode: 'CAD' })

describe('PriceTag', () => {
  it('shows the price alone when the piece is not on sale', () => {
    const { container } = render(<PriceTag price="$49.00" was={null} />)
    expect(container).toHaveTextContent('$49.00')
    expect(container.querySelector('s')).toBeNull()
  })

  it('strikes through the compare-at price after the price, read as "was"', () => {
    const { container } = render(<PriceTag price="From $20.00" was={cad('30.00')} />)
    const struck = container.querySelector('s')!
    expect(struck).toHaveClass('line-through')
    expect(struck).toHaveTextContent('was $30.00')
    expect(container.textContent!.indexOf('From $20.00')).toBeLessThan(container.textContent!.indexOf('$30.00'))
  })
})

describe('LinePrice', () => {
  const line = (quantity: number, total: string, each: string) =>
    ({ id: 'l', quantity, cost: { totalAmount: cad(total), amountPerQuantity: cad(each) } }) as unknown as ShopifyCartLine

  it('shows the line total, and the price of one piece when there are several', () => {
    render(<LinePrice line={line(2, '98.00', '49.00')} />)
    expect(screen.getByText('$98.00')).toBeInTheDocument()
    expect(screen.getByText('$49.00 each')).toBeInTheDocument()
  })

  it('shows only the total for a single piece', () => {
    render(<LinePrice line={line(1, '49.00', '49.00')} />)
    expect(screen.getByText('$49.00')).toBeInTheDocument()
    expect(screen.queryByText(/each/)).not.toBeInTheDocument()
  })
})
