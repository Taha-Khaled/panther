// @vitest-environment node
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { isApiError } from '@/lib/api/errors'
import { getAdminGovernorates, updateGovernorateFee } from '@/lib/api/admin/governorates'
import { getGovernorates } from '@/lib/api/governorates'
import { cancelOrder, getGuestOrder, getOrder, getOrders, ORDERS_PAGE_SIZE, placeGuestOrder, placeOrder } from '@/lib/api/orders'
import { cartItem, RIBBED_TOP_WHITE_S } from '../../fixtures/cart'
import { governorates } from '../../fixtures/governorates'
import { confirmedOrder, orderDetails, pendingOrder } from '../../fixtures/orders'
import { guestOrders } from '../../msw/governorates'
import { createCookieJar, type CookieJar } from '../../helpers/cookie-jar'
import { apiError } from '../../msw/handlers'
import { server } from '../../msw/server'
import { serverCart, setServerCart, setServerOrders } from '../../msw/shopping'

let jar: CookieJar
let requestHeaders = new Headers()

vi.mock('next/headers', () => ({ cookies: async () => jar, headers: async () => requestHeaders }))

const API = 'http://api.test'

const shipping = {
  shippingName: 'Demo Customer',
  shippingPhone: '+201000000002',
  governorateId: 1,
  addressLine: '12 Tahrir Street',
}

beforeEach(() => {
  jar = createCookieJar({ store_at: 'access-1' })
  requestHeaders = new Headers()
})

describe('orders API', () => {
  it('places an order from the server cart', async () => {
    setServerCart([cartItem(RIBBED_TOP_WHITE_S, 2)])
    const order = await placeOrder(shipping)
    expect(order).toMatchObject({ status: 'Pending', total: 650, shippingName: 'Demo Customer' })
    expect(serverCart()).toEqual([])
  })

  it('lists orders with a page size of 10, newest first', async () => {
    let url: URL | undefined
    setServerOrders([orderDetails({ id: 1, orderNumber: 'ORD-0001' }), orderDetails({ id: 2, orderNumber: 'ORD-0002' })])
    server.events.on('request:start', ({ request }) => {
      if (request.url.includes('/api/orders')) url = new URL(request.url)
    })
    const page = await getOrders(2)
    server.events.removeAllListeners()
    expect(url?.searchParams.get('page')).toBe('2')
    expect(url?.searchParams.get('pageSize')).toBe(String(ORDERS_PAGE_SIZE))
    expect(page).toMatchObject({ page: 2, totalCount: 2, items: [] })
    await expect(getOrders(1)).resolves.toMatchObject({ items: [{ orderNumber: 'ORD-0002' }, { orderNumber: 'ORD-0001' }] })
  })

  it('reads one order, or null when it is unknown or another customer’s', async () => {
    setServerOrders([pendingOrder])
    await expect(getOrder(pendingOrder.id)).resolves.toMatchObject({ orderNumber: pendingOrder.orderNumber })
    await expect(getOrder(12345)).resolves.toBeNull()
  })

  it('rethrows other errors when reading an order', async () => {
    server.use(http.get(`${API}/api/orders/:id`, () => HttpResponse.json({}, { status: 500 })))
    await expect(getOrder(1)).rejects.toSatisfy((e) => isApiError(e) && e.code === 'unexpected')
  })

  it('cancels a Pending order and refuses a Confirmed one', async () => {
    setServerOrders([orderDetails(), confirmedOrder])
    await expect(cancelOrder(pendingOrder.id)).resolves.toMatchObject({ status: 'Cancelled', canCancel: false })
    await expect(cancelOrder(confirmedOrder.id)).rejects.toSatisfy(
      (e) => isApiError(e) && e.code === 'orderCannotBeCancelled',
    )
  })

  it('passes the API error code through', async () => {
    server.use(http.post(`${API}/api/orders/:id/cancel`, () => apiError(409, 'orderConflict', 'Conflict.')))
    await expect(cancelOrder(9)).rejects.toSatisfy((e) => isApiError(e) && e.code === 'orderConflict')
  })
})

describe('guest orders API', () => {
  it('places a guest order without a session and returns its token', async () => {
    let authorization: string | null = 'unset'
    server.events.on('request:start', ({ request }) => {
      if (request.url.endsWith('/api/orders/guest')) authorization = request.headers.get('authorization')
    })
    const order = await placeGuestOrder({ ...shipping, governorateId: 3, items: [{ variantId: RIBBED_TOP_WHITE_S, quantity: 2 }] })
    server.events.removeAllListeners()
    expect(authorization).toBeNull()
    expect(order).toMatchObject({ subtotal: 600, shippingFee: 65, total: 665, governorateId: 3, city: 'الإسكندرية' })
    expect(order.accessToken).toBe(guestOrders()[0].accessToken)
  })

  it('reads a guest order by its token, or null for an unknown token', async () => {
    const placed = await placeGuestOrder({ ...shipping, items: [{ variantId: RIBBED_TOP_WHITE_S, quantity: 1 }] })
    await expect(getGuestOrder(placed.accessToken)).resolves.toMatchObject({ id: placed.id, total: 350 })
    await expect(getGuestOrder('unknown-token')).resolves.toBeNull()
  })

  it('rethrows other errors when reading a guest order', async () => {
    server.use(http.get(`${API}/api/orders/guest/:token`, () => HttpResponse.json({}, { status: 500 })))
    await expect(getGuestOrder('some-token')).rejects.toSatisfy((e) => isApiError(e) && e.code === 'unexpected')
  })
})

describe('shopper IP on guest orders', () => {
  const sentClientIp = async () => {
    let clientIp: string | null | undefined
    server.events.on('request:start', ({ request }) => {
      if (request.url.endsWith('/api/orders/guest')) clientIp = request.headers.get('x-client-ip')
    })
    await placeGuestOrder({ ...shipping, items: [{ variantId: RIBBED_TOP_WHITE_S, quantity: 1 }] })
    server.events.removeAllListeners()
    return clientIp
  }

  it('sends the first X-Forwarded-For hop', async () => {
    requestHeaders = new Headers({ 'x-forwarded-for': ' 41.33.1.2 , 10.0.0.1', 'x-real-ip': '9.9.9.9' })
    await expect(sentClientIp()).resolves.toBe('41.33.1.2')
  })

  it('falls back to X-Real-IP', async () => {
    requestHeaders = new Headers({ 'x-real-ip': '41.33.1.3' })
    await expect(sentClientIp()).resolves.toBe('41.33.1.3')
  })

  it('sends nothing when the request headers cannot be read', async () => {
    requestHeaders = undefined as unknown as Headers
    await expect(sentClientIp()).resolves.toBeNull()
  })

  it('sends nothing without a usable IP', async () => {
    requestHeaders = new Headers({ 'x-forwarded-for': 'x'.repeat(65) })
    await expect(sentClientIp()).resolves.toBeNull()
  })
})

describe('governorates API', () => {
  it('lists the governorates in order, anonymously', async () => {
    await expect(getGovernorates()).resolves.toEqual(governorates)
  })

  it('lists and updates fees as an admin', async () => {
    await expect(getAdminGovernorates()).resolves.toHaveLength(governorates.length)
    await expect(updateGovernorateFee(2, 70)).resolves.toEqual({ ...governorates[1], shippingFee: 70 })
    await expect(updateGovernorateFee(99, 70)).rejects.toSatisfy((e) => isApiError(e) && e.status === 404)
  })
})
