// @vitest-environment node
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { getCategories, getCategoriesOrEmpty, getFilterOptions, getProduct, getProducts } from '@/lib/api/catalog'
import { createCookieJar } from '../../helpers/cookie-jar'
import { apiError, callCount } from '../../msw/handlers'
import { server } from '../../msw/server'

vi.mock('next/headers', () => ({ cookies: async () => createCookieJar() }))

const API = 'http://api.test'

/** Records the query of every product list request, answering with an empty page. */
function captureProductQueries() {
  const queries: string[] = []
  server.use(
    http.get(`${API}/api/products`, ({ request }) => {
      queries.push(new URL(request.url).search)
      return HttpResponse.json({ items: [], page: 1, pageSize: 12, totalCount: 0, totalPages: 0 })
    }),
  )
  return queries
}

describe('catalog API', () => {
  it('loads only the Men collection from the category tree, with its subcategories', async () => {
    const tree = await getCategories()
    expect(tree.map((c) => c.name)).toEqual(['Men'])
    expect(tree[0].children.map((c) => c.slug)).toEqual(['men-t-shirts', 'men-shirts', 'men-pants'])
  })

  it('loads no categories when the API has no Men collection', async () => {
    server.use(
      http.get(`${API}/api/categories`, () =>
        HttpResponse.json([{ name: 'Women', slug: 'women', children: [{ name: 'Tops', slug: 'women-tops' }] }]),
      ),
    )
    await expect(getCategories()).resolves.toEqual([])
  })

  it('falls back to no categories when the tree cannot be loaded', async () => {
    await expect(getCategoriesOrEmpty()).resolves.toHaveLength(1)
    server.use(http.get(`${API}/api/categories`, () => HttpResponse.error()))
    await expect(getCategoriesOrEmpty()).resolves.toEqual([])
  })

  it("does not swallow Next.js's internal dynamic-rendering error", async () => {
    const { DynamicServerError } = await import('next/dist/client/components/hooks-server-context')
    const signal = new DynamicServerError('dynamic')
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(signal)
    await expect(getCategoriesOrEmpty()).rejects.toBe(signal)
  })

  it('lists the 6 Men products with the default page of 12', async () => {
    const page = await getProducts()
    expect(page).toMatchObject({ totalCount: 6, totalPages: 1, page: 1 })
    expect(page.items).toHaveLength(6)
  })

  it('limits the list to the Men collection when no category is given, without loading the tree', async () => {
    const queries = captureProductQueries()
    await getProducts()
    await getProducts({ category: 'men' })
    expect(queries).toEqual(['?category=men', '?category=men'])
    expect(callCount('GET /api/categories')).toBe(0)
  })

  it('passes every list parameter to the API and drops featured=false', async () => {
    const queries = captureProductQueries()
    await getProducts({
      search: 'shirt',
      category: 'men-shirts',
      color: ['Black'],
      size: ['M', 'L'],
      minPrice: 100,
      maxPrice: 900,
      featured: false,
      sort: 'priceAsc',
      page: 2,
      pageSize: 12,
    })
    expect(queries).toEqual([
      '?search=shirt&category=men-shirts&color=Black&size=M&size=L&minPrice=100&maxPrice=900&sort=priceAsc&page=2&pageSize=12',
    ])
  })

  it('sends featured=true when asked', async () => {
    const page = await getProducts({ featured: true })
    expect(page.items.map((p) => p.name)).toEqual([
      'Classic Cotton T-Shirt',
      'Oxford Button-Down Shirt',
      'Classic Denim Jeans',
    ])
  })

  it('rejects an unknown category with categoryNotFound', async () => {
    await expect(getProducts({ category: 'nope' })).rejects.toMatchObject({ code: 'categoryNotFound', status: 404 })
    await expect(getFilterOptions('nope')).rejects.toMatchObject({ code: 'categoryNotFound' })
  })

  it.each(['women', 'women-tops', 'shoes', 'shoes-sneakers'])(
    'rejects %s, a category outside the Men collection, without listing its products',
    async (category) => {
      const queries = captureProductQueries()
      await expect(getProducts({ category })).rejects.toMatchObject({ code: 'categoryNotFound', status: 404 })
      await expect(getFilterOptions(category)).rejects.toMatchObject({ code: 'categoryNotFound', status: 404 })
      expect(queries).toEqual([])
      expect(callCount('GET /api/products/filters')).toBe(0)
    },
  )

  it('rejects every category but Men when the API has no Men collection', async () => {
    server.use(http.get(`${API}/api/categories`, () => HttpResponse.json([])))
    await expect(getProducts({ category: 'men-shirts' })).rejects.toMatchObject({ code: 'categoryNotFound' })
  })

  it('loads a product by slug', async () => {
    const product = await getProduct('classic-cotton-t-shirt')
    expect(product?.colors.map((c) => c.name)).toEqual(['Black', 'White', 'Navy'])
  })

  it.each(['basic-ribbed-top', 'everyday-white-sneakers'])(
    'returns null for %s, a product outside the Men collection',
    async (slug) => {
      await expect(getProduct(slug)).resolves.toBeNull()
      expect(callCount('GET /api/products/:slug')).toBe(1)
      expect(callCount('GET /api/categories')).toBe(1)
    },
  )

  it('returns null for an unknown or inactive product', async () => {
    await expect(getProduct('does-not-exist')).resolves.toBeNull()
  })

  it('encodes the slug in the path', async () => {
    let path: string | undefined
    server.use(
      http.get(`${API}/api/products/:slug`, ({ request }) => {
        path = new URL(request.url).pathname
        return apiError(404, 'productNotFound', 'Product not found.')
      }),
    )
    await getProduct('a/b c')
    expect(path).toBe('/api/products/a%2Fb%20c')
  })

  it('rethrows other product errors', async () => {
    server.use(http.get(`${API}/api/products/:slug`, () => apiError(500, 'internalError', 'Unexpected error.')))
    await expect(getProduct('classic-cotton-t-shirt')).rejects.toMatchObject({ code: 'internalError' })
  })

  it('loads filter options for the Men collection or one of its categories', async () => {
    await expect(getFilterOptions()).resolves.toMatchObject({ minPrice: 350, maxPrice: 1100 })
    await expect(getFilterOptions('men')).resolves.toMatchObject({ minPrice: 350, maxPrice: 1100 })
    await expect(getFilterOptions('men-pants')).resolves.toMatchObject({ minPrice: 900, maxPrice: 1100 })
  })
})
