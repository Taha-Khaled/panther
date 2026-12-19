import 'server-only'
import { headers } from 'next/headers'
import { apiFetch } from './client'
import { isApiError } from './errors'
import type { GuestOrderDetails, GuestOrderInput, OrderDetails, OrderSummary, PagedResult, PlaceOrderInput } from './types'

// The customer's own orders (specs/003-backend-shopping/contracts/api.md "Orders"). Every call
// needs a Customer session; errors are thrown as `ApiError`.

/** Orders per page in "My orders" (spec FR-029). */
export const ORDERS_PAGE_SIZE = 10

/** Checkout: creates the order from the server cart. */
export function placeOrder(input: PlaceOrderInput): Promise<OrderDetails> {
  return apiFetch<OrderDetails>('/api/orders', { method: 'POST', body: input, auth: true })
}

export function getOrders(page: number): Promise<PagedResult<OrderSummary>> {
  return apiFetch<PagedResult<OrderSummary>>('/api/orders', {
    query: { page, pageSize: ORDERS_PAGE_SIZE },
    auth: true,
  })
}

/** Null for an unknown order or another customer's (404 `orderNotFound`). */
export async function getOrder(id: number): Promise<OrderDetails | null> {
  try {
    return await apiFetch<OrderDetails>(`/api/orders/${id}`, { auth: true })
  } catch (error) {
    if (isApiError(error) && error.code === 'orderNotFound') return null
    throw error
  }
}

export function cancelOrder(id: number): Promise<OrderDetails> {
  return apiFetch<OrderDetails>(`/api/orders/${id}/cancel`, { method: 'POST', auth: true })
}

/**
 * The shopper's IP from the proxy headers (first X-Forwarded-For hop, else X-Real-IP): every guest
 * order reaches the API from this server, so the API's abuse limit needs the real shopper.
 */
export async function shopperIp(): Promise<string | undefined> {
  let list: Headers
  try {
    list = new Headers(await headers())
  } catch {
    // Outside a request (or no headers available): the API falls back to the caller's IP.
    return undefined
  }
  const forwarded = list.get('x-forwarded-for')?.split(',')[0]?.trim()
  const ip = forwarded || list.get('x-real-ip')?.trim()
  return ip && ip.length <= 64 ? ip : undefined
}

/** Guest checkout (anonymous): creates the order from the visitor's cart lines. */
export async function placeGuestOrder(input: GuestOrderInput): Promise<GuestOrderDetails> {
  return apiFetch<GuestOrderDetails>('/api/orders/guest', { method: 'POST', body: input, clientIp: await shopperIp() })
}

/** A guest order by its secret token; null for an unknown token (404). */
export async function getGuestOrder(accessToken: string): Promise<OrderDetails | null> {
  try {
    return await apiFetch<OrderDetails>(`/api/orders/guest/${encodeURIComponent(accessToken)}`)
  } catch (error) {
    if (isApiError(error) && error.status === 404) return null
    throw error
  }
}
