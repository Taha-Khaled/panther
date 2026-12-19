import { render, screen } from '@testing-library/react'
import { http } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ProductPage, { generateMetadata } from '@/app/(store)/products/[slug]/page'
import { writeSession } from '@/lib/auth/cookies'
import { adminUser, authResponse, customerUser } from '../fixtures/auth'
import { createCookieJar } from '../helpers/cookie-jar'
import { apiError, callCount } from '../msw/handlers'
import { server } from '../msw/server'

let jar = createCookieJar()
vi.mock('next/headers', () => ({ cookies: async () => jar }))
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}))

beforeEach(() => {
  jar = createCookieJar()
})

const params = (slug: string) => ({ params: Promise.resolve({ slug }) })
const NBSP = ' '

describe('product page', () => {
  it('shows the product with its price, category and color picker', async () => {
    render(await ProductPage(params('classic-cotton-t-shirt')))
    expect(screen.getByRole('heading', { level: 1, name: 'Classic Cotton T-Shirt' })).toBeInTheDocument()
    expect(screen.getByText(/^EGP.350\.00$/).textContent).toBe(`EGP${NBSP}350.00`)
    expect(screen.getByText('Classic Cotton T-Shirt from the seed catalog.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'T-Shirts' })).toHaveAttribute('href', '/products?category=men-t-shirts')
    expect(screen.getByRole('group', { name: /^Color/ })).toBeInTheDocument()
  })

  it('shows the price before the discount struck through with the percent off', async () => {
    render(await ProductPage(params('oxford-button-down-shirt')))
    expect(screen.getByText('Original price').closest('s')).toHaveTextContent(/^Original price EGP.900\.00$/)
    expect(screen.getByText('Sale price').parentElement).toHaveTextContent(/^Sale price EGP.750\.00$/)
    expect(screen.getByText('-17%')).toBeInTheDocument()
  })

  it('loads images from the images host', async () => {
    render(await ProductPage(params('classic-cotton-t-shirt')))
    const src = decodeURIComponent(screen.getByRole('img', { name: 'Classic Cotton T-Shirt – Black' }).getAttribute('src') ?? '')
    expect(src).toContain('http://api.test/images/products/classic-cotton-t-shirt-black.jpg')
  })

  it('lets a visitor add to the guest cart (006)', async () => {
    render(await ProductPage(params('classic-cotton-t-shirt')))
    expect(screen.getByRole('button', { name: 'Add to cart' })).toBeInTheDocument()
  })

  it('shows an admin no add-to-cart (006 AC 10)', async () => {
    writeSession(jar, authResponse(adminUser))
    render(await ProductPage(params('classic-cotton-t-shirt')))
    expect(screen.queryByRole('button', { name: 'Add to cart' })).not.toBeInTheDocument()
  })

  it('lets a customer add to the server cart (006 FR-006)', async () => {
    writeSession(jar, authResponse(customerUser))
    render(await ProductPage(params('classic-cotton-t-shirt')))
    expect(screen.getByRole('button', { name: 'Add to cart' })).toBeInTheDocument()
  })

  it('shows the 404 page for an unknown or inactive product (AC6)', async () => {
    await expect(ProductPage(params('does-not-exist'))).rejects.toMatchObject({ digest: expect.stringContaining('404') })
  })

  it.each(['basic-ribbed-top', 'running-shoes'])(
    'shows the 404 page for %s, a product outside the Men collection',
    async (slug) => {
      await expect(ProductPage(params(slug))).rejects.toMatchObject({ digest: expect.stringContaining('404') })
    },
  )

  it('lets other API errors reach the error page', async () => {
    server.use(http.get('http://api.test/api/products/:slug', () => apiError(500, 'internalError', 'Unexpected error.')))
    await expect(ProductPage(params('classic-cotton-t-shirt'))).rejects.toMatchObject({ code: 'internalError' })
  })
})

describe('product page metadata', () => {
  it('uses the product name as title and its description', async () => {
    await expect(generateMetadata(params('oxford-button-down-shirt'))).resolves.toEqual({
      title: 'Oxford Button-Down Shirt',
      description: 'Oxford Button-Down Shirt from the seed catalog.',
    })
  })

  it('is the 404 page for an unknown product', async () => {
    await expect(generateMetadata(params('does-not-exist'))).rejects.toMatchObject({
      digest: expect.stringContaining('404'),
    })
  })

  it('is the 404 page for a product outside the Men collection', async () => {
    await expect(generateMetadata(params('classic-loafers'))).rejects.toMatchObject({
      digest: expect.stringContaining('404'),
    })
  })

  it('loads the product and the category tree once each for the metadata', async () => {
    await generateMetadata(params('slim-fit-chinos'))
    expect(callCount('GET /api/products/:slug')).toBe(1)
    expect(callCount('GET /api/categories')).toBe(1)
  })
})
