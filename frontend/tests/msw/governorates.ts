import { http, HttpResponse } from 'msw'
import type { Governorate, GuestOrderDetails, GuestOrderInput } from '@/lib/api/types'
import { fixtureVariant } from '../fixtures/cart'
import { governorates as initialGovernorates } from '../fixtures/governorates'
import { orderDetails } from '../fixtures/orders'
import { api, apiError, count, hasBearer, unauthorized } from './common'

// A small fake of the governorate endpoints and guest checkout with per-test state (reset after each
// test in tests/setup.ts). Tests that need a specific error override a route with `server.use(...)`.

const MAX_FEE = 100_000

interface GovernorateState {
  governorates: Governorate[]
  guestOrders: GuestOrderDetails[]
}

const state: GovernorateState = { governorates: [], guestOrders: [] }

export function resetGovernorateState() {
  state.governorates = initialGovernorates.map((g) => ({ ...g }))
  state.guestOrders = []
}
resetGovernorateState()

export function serverGovernorates(): Governorate[] {
  return state.governorates
}

export function guestOrders(): GuestOrderDetails[] {
  return state.guestOrders
}

export function setGuestOrders(orders: GuestOrderDetails[]) {
  state.guestOrders = [...orders]
}

function changedLines(items: GuestOrderInput['items']) {
  return items.flatMap(({ variantId, quantity }) => {
    const variant = fixtureVariant(variantId)
    if (!variant) return [{ itemId: null, variantId, status: 'unavailable', maxQuantity: 0 }]
    if (variant.maxQuantity === 0) return [{ itemId: null, variantId, status: 'outOfStock', maxQuantity: 0 }]
    if (quantity > variant.maxQuantity) return [{ itemId: null, variantId, status: 'quantityReduced', maxQuantity: variant.maxQuantity }]
    return []
  })
}

function placeGuestOrder(body: GuestOrderInput) {
  const governorate = state.governorates.find((g) => g.id === body.governorateId)
  if (!governorate) return apiError(400, 'validationFailed', 'Invalid.', { governorateId: ['Unknown governorate.'] })
  if (!Array.isArray(body.items) || body.items.length === 0) {
    return apiError(400, 'validationFailed', 'Invalid.', { items: ['At least one item is required.'] })
  }
  const changed = changedLines(body.items)
  if (changed.length > 0) return apiError(409, 'cartChanged', 'Some items in your cart changed.', undefined, { items: changed })

  const items = body.items.map(({ variantId, quantity }) => {
    const variant = fixtureVariant(variantId)!
    return {
      productVariantId: variantId,
      productName: variant.productName,
      colorName: variant.colorName,
      sizeName: variant.sizeName,
      unitPrice: variant.price,
      quantity,
      lineTotal: variant.price * quantity,
    }
  })
  const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0)
  const id = 2000 + state.guestOrders.length + 1
  const order: GuestOrderDetails = {
    ...orderDetails({
      id,
      orderNumber: `ORD-${id}`,
      shippingName: body.shippingName,
      shippingPhone: body.shippingPhone,
      governorateId: governorate.id,
      city: governorate.nameAr,
      addressLine: body.addressLine,
      notes: body.notes ?? null,
      items,
      subtotal,
      shippingFee: governorate.shippingFee,
      total: subtotal + governorate.shippingFee,
    }),
    accessToken: `guest-token-${id}`,
  }
  state.guestOrders.push(order)
  return HttpResponse.json(order, { status: 201 })
}

export const governorateHandlers = [
  http.get(api('/api/governorates'), () => {
    count('GET /api/governorates')
    return HttpResponse.json(state.governorates)
  }),

  http.post(api('/api/orders/guest'), async ({ request }) => {
    count('POST /api/orders/guest')
    return placeGuestOrder((await request.json()) as GuestOrderInput)
  }),

  http.get(api('/api/orders/guest/:token'), ({ params }) => {
    count('GET /api/orders/guest/:token')
    const order = state.guestOrders.find((o) => o.accessToken === params.token)
    if (!order) return apiError(404, 'orderNotFound', 'Order not found.')
    // Reading an order does not return its token again.
    return HttpResponse.json({ ...order, accessToken: undefined })
  }),

  http.get(api('/api/admin/governorates'), ({ request }) => {
    count('GET /api/admin/governorates')
    return hasBearer(request) ? HttpResponse.json(state.governorates) : unauthorized()
  }),

  http.put(api('/api/admin/governorates/:id'), async ({ request, params }) => {
    count('PUT /api/admin/governorates/:id')
    if (!hasBearer(request)) return unauthorized()
    const governorate = state.governorates.find((g) => g.id === Number(params.id))
    if (!governorate) return apiError(404, 'governorateNotFound', 'Governorate not found.')
    const { shippingFee } = (await request.json()) as { shippingFee: number }
    if (typeof shippingFee !== 'number' || shippingFee < 0 || shippingFee > MAX_FEE) {
      return apiError(400, 'validationFailed', 'Invalid.', { shippingFee: ['Shipping fee must be between 0 and 100000.'] })
    }
    governorate.shippingFee = shippingFee
    return HttpResponse.json(governorate)
  }),
]
