import { render, screen, within } from '@testing-library/react'
import { http } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import HomePage from '@/app/(store)/page'
import { createCookieJar } from '../helpers/cookie-jar'
import { apiError } from '../msw/handlers'
import { server } from '../msw/server'

vi.mock('next/headers', () => ({ cookies: async () => createCookieJar() }))

async function renderHome() {
  render(await HomePage())
}

describe('home page', () => {
  it("introduces Panther's men's collection with the logo", async () => {
    await renderHome()
    expect(screen.getByRole('heading', { level: 1, name: "Panther men's collection" })).toBeInTheDocument()
    const logo = document.querySelector('section img[alt=""]')
    expect(logo?.getAttribute('src')).toContain('panther-logo.png')
  })

  it('shows the 3 featured Men products with images and EGP prices (AC1)', async () => {
    await renderHome()
    const featured = screen.getByRole('region', { name: 'Featured products' })
    expect(within(featured).getAllByRole('article')).toHaveLength(3)
    expect(within(featured).getAllByRole('img')).toHaveLength(3)
    expect(within(featured).getAllByText(/^EGP.\d/)).toHaveLength(3)
    expect(within(featured).getAllByRole('article').map((card) => within(card).getByRole('heading').textContent)).toEqual([
      'Classic Cotton T-Shirt',
      'Oxford Button-Down Shirt',
      'Classic Denim Jeans',
    ])
  })

  it('links to the subcategories of the Men collection', async () => {
    await renderHome()
    const categories = screen.getByRole('region', { name: 'Shop by category' })
    const links = within(categories).getAllByRole('link')
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['T-Shirts', '/products?category=men-t-shirts'],
      ['Shirts', '/products?category=men-shirts'],
      ['Pants', '/products?category=men-pants'],
    ])
  })

  it('links to the whole collection', async () => {
    await renderHome()
    expect(screen.getByRole('link', { name: 'Shop the collection' })).toHaveAttribute('href', '/products')
  })

  it('still shows the featured products when the categories cannot be loaded', async () => {
    server.use(http.get('http://api.test/api/categories', () => apiError(500, 'internalError', 'Unexpected error.')))
    await renderHome()
    expect(screen.queryByRole('region', { name: 'Shop by category' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('article')).toHaveLength(3)
  })
})
