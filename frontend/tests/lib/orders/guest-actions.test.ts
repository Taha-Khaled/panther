// @vitest-environment node
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { writeSession } from '@/lib/auth/cookies'
import { placeGuestOrderAction } from '@/lib/orders/guest-actions'
import { authResponse, customerUser } from '../../fixtures/auth'
import { GRAPHIC_TEE_BLACK_S, TSHIRT_BLACK_M } from '../../fixtures/cart'
import { createCookieJar, type CookieJar } from '../../helpers/cookie-jar'
import { apiError, callCount } from '../../msw/handlers'
import { guestOrders } from '../../msw/governorates'
import { server } from '../../msw/server'

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar, headers: async () => new Headers() }))

const API = 'http://api.test'
const shipping = { shippingName: ' Guest Buyer ', shippingPhone: '01001234567', governorateId: 2, addressLine: '5 Corniche Road', notes: '' }
const lines = [{ variantId: GRAPHIC_TEE_BLACK_S, slug: 'graphic-oversized-tee', quantity: 2 }]

beforeEach(() => {
  jar = createCookieJar()
})

describe('placeGuestOrderAction', () => {
  it('places the order with ids and quantities only and returns its token', async () => {
    const bodies: unknown[] = []
    server.events.on('request:start', async ({ request }) => {
      if (request.url.endsWith('/api/orders/guest')) bodies.push(await request.clone().json())
    })
    await expect(placeGuestOrderAction(shipping, lines)).resolves.toEqual({ ok: true, accessToken: 'guest-token-2001' })
    server.events.removeAllListeners()
    expect(bodies).toEqual([
      {
        shippingName: 'Guest Buyer',
        shippingPhone: '01001234567',
        governorateId: 2,
        addressLine: '5 Corniche Road',
        items: [{ variantId: GRAPHIC_TEE_BLACK_S, quantity: 2 }],
      },
    ])
    expect(guestOrders()[0]).toMatchObject({ subtotal: 900, shippingFee: 55, total: 955, city: 'الجيزة' })
  })

  it('returns field errors for invalid details without calling the API', async () => {
    await expect(placeGuestOrderAction({ ...shipping, governorateId: Number.NaN, shippingName: '' }, lines)).resolves.toEqual({
      ok: false,
      fieldErrors: { shippingName: 'Full name is required.', governorateId: 'Choose your governorate.' },
    })
    expect(callCount('POST /api/orders/guest')).toBe(0)
  })

  it('reports an empty cart without calling the API', async () => {
    await expect(placeGuestOrderAction(shipping, [])).resolves.toEqual({ ok: false, cartEmpty: true })
    expect(callCount('POST /api/orders/guest')).toBe(0)
  })

  it.each([null, 'x', [{ variantId: 0, slug: 'x', quantity: 1 }], [{ variantId: 1, slug: 'a', quantity: 6 }]])(
    'refuses cart lines %j without calling the API',
    async (input) => {
      await expect(placeGuestOrderAction(shipping, input)).resolves.toEqual({ ok: false, formError: 'Something went wrong. Please try again.' })
      expect(callCount('POST /api/orders/guest')).toBe(0)
    },
  )

  it('refuses a signed-in user: customers order from their account', async () => {
    writeSession(jar, authResponse(customerUser))
    await expect(placeGuestOrderAction(shipping, lines)).resolves.toEqual({ ok: false, formError: 'Something went wrong. Please try again.' })
    expect(callCount('POST /api/orders/guest')).toBe(0)
  })

  it('returns the lines that changed (409 cartChanged)', async () => {
    const changed = [{ variantId: TSHIRT_BLACK_M, slug: 'classic-cotton-t-shirt', quantity: 3 }]
    await expect(placeGuestOrderAction(shipping, changed)).resolves.toEqual({
      ok: false,
      changedLines: [{ variantId: TSHIRT_BLACK_M, status: 'quantityReduced', maxQuantity: 1 }],
    })
  })

  it('treats cartChanged without details as no listed lines', async () => {
    server.use(http.post(`${API}/api/orders/guest`, () => apiError(409, 'cartChanged', 'Changed.')))
    await expect(placeGuestOrderAction(shipping, lines)).resolves.toEqual({ ok: false, changedLines: [] })
  })

  it('reports an empty cart from the API', async () => {
    server.use(http.post(`${API}/api/orders/guest`, () => apiError(400, 'cartEmpty', 'The cart is empty.')))
    await expect(placeGuestOrderAction(shipping, lines)).resolves.toEqual({ ok: false, cartEmpty: true })
  })

  it("puts the API's field errors on the matching fields, else one form message", async () => {
    await expect(placeGuestOrderAction({ ...shipping, governorateId: 99 }, lines)).resolves.toEqual({
      ok: false,
      fieldErrors: { governorateId: 'Unknown governorate.' },
    })
    server.use(http.post(`${API}/api/orders/guest`, () => apiError(400, 'validationFailed', 'Invalid.', { items: ['Bad item.'] })))
    await expect(placeGuestOrderAction(shipping, lines)).resolves.toEqual({ ok: false, formError: 'Please check the highlighted fields.' })
  })

  it('translates the API field messages for an Arabic visitor', async () => {
    jar = createCookieJar({ locale: 'ar' })
    await expect(placeGuestOrderAction({ ...shipping, governorateId: 99 }, lines)).resolves.toEqual({
      ok: false,
      fieldErrors: { governorateId: 'راجع الخانة دي.' },
    })
  })

  it('shows the friendly message for anything else', async () => {
    server.use(http.post(`${API}/api/orders/guest`, () => HttpResponse.json({}, { status: 500 })))
    await expect(placeGuestOrderAction(shipping, lines)).resolves.toEqual({ ok: false, formError: 'Something went wrong. Please try again.' })
    server.use(http.post(`${API}/api/orders/guest`, () => apiError(409, 'checkoutConflict', 'Conflict.')))
    await expect(placeGuestOrderAction(shipping, lines)).resolves.toEqual({ ok: false, formError: 'Please try again.' })
  })

  it("lets Next.js's internal errors through", async () => {
    const { DynamicServerError } = await import('next/dist/client/components/hooks-server-context')
    const signal = new DynamicServerError('dynamic')
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(signal)
    await expect(placeGuestOrderAction(shipping, lines)).rejects.toBe(signal)
    fetchSpy.mockRestore()
  })
})
