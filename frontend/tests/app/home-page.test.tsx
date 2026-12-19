import { render, screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import HomePage from '@/app/(store)/page'
import { createCookieJar } from '../helpers/cookie-jar'
import { withLocale } from '../helpers/i18n'
import { apiError, callCount } from '../msw/handlers'
import { server } from '../msw/server'

let jar = createCookieJar()
vi.mock('next/headers', () => ({ cookies: async () => jar }))

beforeEach(() => {
  jar = createCookieJar()
})

async function renderHome() {
  render(await HomePage())
}

describe('home page', () => {
  it('is shown in Arabic, with arrows pointing the reading way', async () => {
    jar = createCookieJar({ locale: 'ar' })
    render(withLocale('ar', await HomePage()))
    expect(screen.getByRole('heading', { level: 1, name: 'تشكيلة Panther الرجالي' })).toBeInTheDocument()
    expect(screen.getByText('الأسعار بالجنيه المصري، والدفع كاش عند الاستلام في كل مصر.')).toBeInTheDocument()
    expect(screen.getByText('اختار القطعة، المقاس، اللون، واطلب مباشرة في خطوات بسيطة.')).toBeInTheDocument()
    const shop = screen.getByRole('link', { name: 'اتفرج على التشكيلة' })
    expect(shop.querySelector('svg')).toHaveClass('rtl:rotate-180')
    expect(screen.getByRole('region', { name: 'وصل جديد' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'المنتجات اللي قبل' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'تسوق حسب القسم' })).toBeInTheDocument()
    const featured = screen.getByRole('region', { name: 'منتجات مميزة' })
    for (const card of within(featured).getAllByRole('article')) expect(card).toHaveTextContent(/ج\.م\./)
  })

  it("introduces Panther's men's collection with the logo", async () => {
    await renderHome()
    expect(screen.getByRole('heading', { level: 1, name: "Panther men's collection" })).toBeInTheDocument()
    const logo = document.querySelector('section img[alt=""]')
    expect(logo?.getAttribute('src')).toContain('panther-logo.png')
    // Black on transparent: inverted in dark mode.
    expect(logo).toHaveClass('dark:invert')
  })

  it('shows the 3 featured Men products with images and EGP prices (AC1)', async () => {
    await renderHome()
    const featured = screen.getByRole('region', { name: 'Featured products' })
    expect(within(featured).getAllByRole('article')).toHaveLength(3)
    expect(within(featured).getAllByRole('img')).toHaveLength(3)
    for (const card of within(featured).getAllByRole('article')) expect(card).toHaveTextContent(/EGP.\d/)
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
    expect(within(screen.getByRole('region', { name: 'Featured products' })).getAllByRole('article')).toHaveLength(3)
  })

  it('shows the newest Men products in a "New arrivals" slider right under the introduction', async () => {
    await renderHome()
    const slider = screen.getByRole('region', { name: 'New arrivals' })
    expect(within(slider).getAllByRole('article')).toHaveLength(6)
    expect(within(slider).getByRole('button', { name: 'Previous products' })).toBeInTheDocument()
    expect(within(slider).getByRole('button', { name: 'Next products' })).toBeInTheDocument()
    const headings = screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)
    expect(headings).toEqual(['New arrivals', 'Shop by category', 'Featured products'])
    expect(callCount('GET /api/products')).toBe(2)
  })

  it('shows the discount on products that are on sale', async () => {
    await renderHome()
    const slider = screen.getByRole('region', { name: 'New arrivals' })
    const chinos = within(slider).getByRole('heading', { name: 'Slim Fit Chinos' }).closest('article')!
    expect(chinos).toHaveTextContent(/Sale price EGP.900\.00/)
    expect(chinos).toHaveTextContent(/Original price EGP.1,200\.00/)
    expect(chinos).toHaveTextContent('-25%')
  })

  it.each([
    ['there are no products', () => HttpResponse.json({ items: [], page: 1, pageSize: 12, totalCount: 0, totalPages: 0 })],
    ['they cannot be loaded', () => apiError(500, 'internalError', 'Unexpected error.')],
  ])('hides the slider when %s', async (_, respond) => {
    server.use(
      http.get('http://api.test/api/products', ({ request }) =>
        new URL(request.url).searchParams.get('sort') === 'newest' ? respond() : undefined,
      ),
    )
    await renderHome()
    expect(screen.queryByRole('region', { name: 'New arrivals' })).not.toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Featured products' })).getAllByRole('article')).toHaveLength(3)
  })
})
