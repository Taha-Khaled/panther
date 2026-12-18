'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { addCartItem, clearCart, removeCartItem, updateCartItem } from '@/lib/api/cart'
import type { I18n } from '@/i18n/format'
import { getI18n } from '@/i18n/server'
import { friendlyMessage } from '@/lib/api/error-messages'
import { isApiError } from '@/lib/api/errors'
import { safeReturnUrl } from '@/lib/auth/return-url'
import { MAX_PER_VARIANT } from './guest-lines'

// The customer's server cart (specs/006-frontend-shopping/contracts/server-actions.md "Customer
// cart"; research R9). Inputs come from the browser, so they are validated here first. Every change
// re-renders the layout so the header count follows (research R5).

export type ActionResult = { ok: true } | { ok: false; message: string }

const MAX_ID = 2_147_483_647
const id = z.number().int().min(1).max(MAX_ID)
const quantity = z.number().int().min(1).max(MAX_PER_VARIANT)

const addSchema = z.object({ variantId: id, quantity, returnPath: z.string().max(2048).optional() })
const updateSchema = z.object({ itemId: id, quantity })
const removeSchema = z.object({ itemId: id })

const CART_PATH = '/cart'
const OK: ActionResult = { ok: true }

/** Bad input from the browser: the generic message in the visitor's language. */
async function invalid(): Promise<ActionResult> {
  return { ok: false, message: (await getI18n()).t.errors.generic }
}

function refreshLayout(): void {
  revalidatePath('/', 'layout')
}

/** The session is no longer valid: clear it, log in and come back (005 session-ended handler). */
function sessionEnded(path: string): never {
  redirect(`/auth/session-ended?returnUrl=${encodeURIComponent(path)}`)
}

/** `maxQuantity` is the total the cart may hold for the variant (research R9, analysis A1). */
function stockMessage(details: unknown, i18n: I18n): string {
  const max = (details as { maxQuantity?: unknown } | undefined)?.maxQuantity
  if (typeof max !== 'number') return friendlyMessage('insufficientStock', i18n.t.errors)
  return max > 0 ? i18n.format(i18n.t.cart.onlyAvailableTotal, { count: max }) : i18n.t.cart.sizeOutOfStock
}

async function failure(error: unknown, path: string): Promise<ActionResult> {
  if (!isApiError(error)) throw error
  if (error.status === 401) sessionEnded(path)
  const i18n = await getI18n()
  if (error.code === 'insufficientStock') return { ok: false, message: stockMessage(error.details, i18n) }
  return { ok: false, message: friendlyMessage(error.code, i18n.t.errors) }
}

export async function addToCartAction(input: unknown): Promise<ActionResult> {
  const parsed = addSchema.safeParse(input)
  if (!parsed.success) return invalid()
  const { variantId, quantity: amount, returnPath } = parsed.data
  try {
    await addCartItem({ variantId, quantity: amount })
  } catch (error) {
    return failure(error, safeReturnUrl(returnPath, '/'))
  }
  refreshLayout()
  return OK
}

export async function updateCartItemAction(input: unknown): Promise<ActionResult> {
  const parsed = updateSchema.safeParse(input)
  if (!parsed.success) return invalid()
  try {
    await updateCartItem(parsed.data.itemId, parsed.data.quantity)
  } catch (error) {
    const result = await failure(error, CART_PATH)
    // The line is gone or no longer sold: show the cart as it is now.
    if (isApiError(error) && (error.code === 'cartItemNotFound' || error.code === 'variantNotFound')) refreshLayout()
    return result
  }
  refreshLayout()
  return OK
}

export async function removeCartItemAction(input: unknown): Promise<ActionResult> {
  const parsed = removeSchema.safeParse(input)
  if (!parsed.success) return invalid()
  try {
    await removeCartItem(parsed.data.itemId)
  } catch (error) {
    // Already removed (e.g. in another tab): the result the customer wanted.
    if (!(isApiError(error) && error.code === 'cartItemNotFound')) return failure(error, CART_PATH)
  }
  refreshLayout()
  return OK
}

export async function clearCartAction(): Promise<ActionResult> {
  try {
    await clearCart()
  } catch (error) {
    return failure(error, CART_PATH)
  }
  refreshLayout()
  return OK
}
