import 'server-only'
import { unstable_rethrow } from 'next/navigation'
import { STORE_COLLECTION } from '@/lib/site'
import { apiFetch } from './client'
import { ApiError, isApiError } from './errors'
import type {
  CategoryNode,
  FilterOptions,
  PagedResult,
  ProductDetails,
  ProductSort,
  ProductSummary,
} from './types'

/** Query parameters of GET /api/products (002 contract). */
export interface ProductListParams {
  search?: string
  category?: string
  color?: readonly string[]
  size?: readonly string[]
  minPrice?: number
  maxPrice?: number
  featured?: boolean
  sort?: ProductSort
  page?: number
  pageSize?: number
}

function getCategoryTree(): Promise<CategoryNode[]> {
  return apiFetch<CategoryNode[]>('/api/categories')
}

/** The store's collection and its subcategories: the only category slugs the storefront shows. */
async function collectionSlugs(): Promise<Set<string>> {
  const root = (await getCategoryTree()).find((category) => category.slug === STORE_COLLECTION)
  return new Set(root ? [root.slug, ...root.children.map((child) => child.slug)] : [])
}

function categoryNotFound(): ApiError {
  return new ApiError({ status: 404, code: 'categoryNotFound', message: 'Category not found.' })
}

/** No category → the whole collection; a category outside the collection → `categoryNotFound`. */
async function scopedCategory(category: string | undefined): Promise<string> {
  if (!category || category === STORE_COLLECTION) return STORE_COLLECTION
  if (!(await collectionSlugs()).has(category)) throw categoryNotFound()
  return category
}

/** The category tree, limited to the store's collection (`STORE_COLLECTION`). */
export async function getCategories(): Promise<CategoryNode[]> {
  return (await getCategoryTree()).filter((category) => category.slug === STORE_COLLECTION)
}

/** The category tree, or none when it cannot be loaded: navigation must never break a page. */
export async function getCategoriesOrEmpty(): Promise<CategoryNode[]> {
  try {
    return await getCategories()
  } catch (error) {
    unstable_rethrow(error)
    return []
  }
}

/** Products of the store's collection; throws `ApiError` `categoryNotFound` for a category outside it. */
export async function getProducts(params: ProductListParams = {}): Promise<PagedResult<ProductSummary>> {
  return apiFetch<PagedResult<ProductSummary>>('/api/products', {
    query: {
      ...params,
      category: await scopedCategory(params.category),
      // The API's default is "all products"; only send the flag when it narrows the list.
      featured: params.featured ? true : undefined,
    },
  })
}

/** Null for an unknown or inactive product (404 `productNotFound`), or one outside the store's collection. */
export async function getProduct(slug: string): Promise<ProductDetails | null> {
  let product: ProductDetails
  try {
    product = await apiFetch<ProductDetails>(`/api/products/${encodeURIComponent(slug)}`)
  } catch (error) {
    if (isApiError(error) && error.code === 'productNotFound') return null
    throw error
  }
  return (await collectionSlugs()).has(product.category.slug) ? product : null
}

/** Filters of the store's collection; throws `ApiError` `categoryNotFound` for a category outside it. */
export async function getFilterOptions(category?: string): Promise<FilterOptions> {
  return apiFetch<FilterOptions>('/api/products/filters', { query: { category: await scopedCategory(category) } })
}
