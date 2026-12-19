'use server'

import { getI18n } from '@/i18n/server'
import { friendlyMessage } from '@/lib/api/error-messages'
import { isApiError } from '@/lib/api/errors'
import { placeGuestOrder } from '@/lib/api/orders'
import type { CartChangedDetails, CartLineStatus, GuestOrderDetails } from '@/lib/api/types'
import { getSession } from '@/lib/auth/session'
import { guestLinesSchema } from '@/lib/cart/guest-lines'
import { type CheckoutField, createCheckoutSchema, toPlaceOrderInput } from '@/lib/validation/checkout-schema'
import { type FieldErrors, zodFieldErrors } from '@/lib/validation/field-errors'
import { checkoutValidationFailure } from './checkout-failure'

// Guest checkout: a visitor orders without an account. The browser sends its cart lines (ids and
// quantities only) with the shipping details; the API prices them, checks stock and returns the
// order with a secret token that opens its page (`/order/{token}`). Nothing else is trusted.

/** A line the API could not sell as it was (409 `cartChanged`). */
export interface GuestChangedLine {
  variantId: number
  status: CartLineStatus
  /** What can still be bought of this item (0 when none). */
  maxQuantity: number
}

export type PlaceGuestOrderResult =
  | { ok: true; accessToken: string }
  | { ok: false; fieldErrors: FieldErrors<CheckoutField> }
  | { ok: false; formError: string }
  | { ok: false; changedLines: GuestChangedLine[] }
  /** Nothing to order: the cart is empty. */
  | { ok: false; cartEmpty: true }

const guestOrderLinesSchema = guestLinesSchema.refine((lines) => lines.length > 0)

function changedLines(details: unknown): GuestChangedLine[] {
  const reported = (details as Partial<CartChangedDetails> | undefined)?.items ?? []
  return reported.map(({ variantId, status, maxQuantity }) => ({ variantId, status, maxQuantity }))
}

/** Places a guest order from the visitor's cart lines; on success returns the order's token. */
export async function placeGuestOrderAction(shipping: unknown, lines: unknown): Promise<PlaceGuestOrderResult> {
  const i18n = await getI18n()
  const parsed = createCheckoutSchema(i18n.t.validation).safeParse(shipping)
  if (!parsed.success) return { ok: false, fieldErrors: zodFieldErrors<CheckoutField>(parsed.error) }
  if (Array.isArray(lines) && lines.length === 0) return { ok: false, cartEmpty: true }
  const items = guestOrderLinesSchema.safeParse(lines)
  if (!items.success) return { ok: false, formError: i18n.t.errors.generic }
  // Signed-in users order from their account (customers) or not at all (admins).
  if (await getSession()) return { ok: false, formError: i18n.t.errors.generic }

  let order: GuestOrderDetails
  try {
    order = await placeGuestOrder({
      ...toPlaceOrderInput(parsed.data),
      items: items.data.map(({ variantId, quantity }) => ({ variantId, quantity })),
    })
  } catch (error) {
    if (!isApiError(error)) throw error
    if (error.code === 'cartChanged') return { ok: false, changedLines: changedLines(error.details) }
    if (error.code === 'cartEmpty') return { ok: false, cartEmpty: true }
    if (error.code === 'validationFailed') return checkoutValidationFailure(error, i18n)
    return { ok: false, formError: friendlyMessage(error.code, i18n.t.errors) }
  }
  return { ok: true, accessToken: order.accessToken }
}
