import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { discountPercent, Price } from '@/components/catalog/price'

const NBSP = ' '

describe('Price', () => {
  it('shows just the price when there is no discount', () => {
    const { container } = render(<Price price={350} />)
    expect(container).toHaveTextContent(`EGP${NBSP}350.00`)
    expect(container.querySelector('s')).toBeNull()
    expect(screen.queryByText(/%$/)).not.toBeInTheDocument()
    expect(screen.queryByText('Sale price')).not.toBeInTheDocument()
  })

  it('ignores a price before discount that is not above the price', () => {
    const { container } = render(<Price price={350} compareAtPrice={350} />)
    expect(container.querySelector('s')).toBeNull()
    expect(container).toHaveTextContent(`EGP${NBSP}350.00`)
  })

  it('shows the old price struck through, the sale price and the percent off, named for screen readers', () => {
    const { container } = render(<Price price={750} compareAtPrice={900} />)
    const old = container.querySelector('s')
    expect(old).toHaveTextContent(`Original price EGP${NBSP}900.00`)
    expect(old).toHaveClass('text-muted-foreground')
    expect(screen.getByText('Original price')).toHaveClass('sr-only')
    expect(screen.getByText('Sale price')).toHaveClass('sr-only')
    expect(screen.getByText('Sale price').parentElement).toHaveTextContent(`Sale price EGP${NBSP}750.00`)
    expect(screen.getByText('-17%')).toBeInTheDocument()
  })

  it('is larger on the product page', () => {
    const { container, rerender } = render(<Price price={350} size="lg" />)
    expect(container.firstChild).toHaveClass('text-xl')
    rerender(<Price price={300} compareAtPrice={400} size="lg" />)
    expect(container.firstChild).toHaveClass('text-xl')
    expect(container.querySelector('s')).toHaveClass('text-base')
  })

  it('leaves out a percent that rounds to 0', () => {
    const { container } = render(<Price price={999.99} compareAtPrice={1000} />)
    expect(container.querySelector('s')).toHaveTextContent(`EGP${NBSP}1,000.00`)
    expect(screen.queryByText(/%$/)).not.toBeInTheDocument()
  })
})

describe('discountPercent', () => {
  it.each([
    [300, 400, 25],
    [750, 900, 17],
    [450, 600, 25],
    [1, 3, 67],
    [999.99, 1000, 0],
  ])('%s instead of %s is %s%% off', (price, compareAtPrice, percent) => {
    expect(discountPercent(price, compareAtPrice)).toBe(percent)
  })
})
