import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SiteFooter } from '@/components/layout/site-footer'
import { categories } from '../../fixtures/catalog'

const men = categories.filter((category) => category.slug === 'men')

describe('SiteFooter', () => {
  it('names the store, states EGP prices and links to all products', () => {
    render(<SiteFooter />)
    expect(screen.getByText('Panther')).toBeInTheDocument()
    expect(screen.getByText("Men's clothing. All prices in EGP. Cash on delivery.")).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'All products' })).toHaveAttribute('href', '/products')
  })

  it('links to each subcategory of the collection', () => {
    render(<SiteFooter categories={men} />)
    const nav = screen.getByRole('navigation', { name: 'Footer' })
    expect(within(nav).getAllByRole('link').map((link) => link.textContent)).toEqual([
      'All products',
      'T-Shirts',
      'Shirts',
      'Pants',
    ])
    expect(within(nav).getByRole('link', { name: 'Shirts' })).toHaveAttribute('href', '/products?category=men-shirts')
  })

  it('links to the social media pages', () => {
    render(<SiteFooter />)
    const social = screen.getByRole('list', { name: 'Social media' })
    expect(within(social).getAllByRole('link')).toHaveLength(3)
  })
})
