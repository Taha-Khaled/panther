'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { getI18n } from '@/i18n/server'
import type { AdminActionResult, CodeMessages } from '@/lib/admin/action-result'
import { apiFailure } from '@/lib/admin/api-failure'
import { isUrlId } from '@/lib/admin/id'
import { changeOrderStatus } from '@/lib/api/admin/orders'
import { isApiError } from '@/lib/api/errors'
import { ORDER_STATUSES } from './list-query'

// Order status changes (specs/007-frontend-admin/contracts/server-actions.md "Orders"; research R9).
// The API decides which moves are allowed; a stale page is refreshed so the current status and its
// actions appear. Cancelling returns stock, so the whole layout (store pages included) is revalidated.
// Messages are in the admin's language.

const statusChangeSchema = z.object({
  orderId: z.number().refine(isUrlId),
  status: z.enum(ORDER_STATUSES),
})

/** Moves an order to one of the statuses the API allows next. */
export async function changeOrderStatusAction(input: unknown): Promise<AdminActionResult> {
  const { t, format } = await getI18n()
  const parsed = statusChangeSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: t.errors.generic }
  const { orderId, status } = parsed.data
  const messages: CodeMessages = {
    invalidStatusTransition: t.admin.orders.invalidTransition,
    orderConflict: t.admin.common.tryAgain,
    orderNotFound: t.admin.orders.gone,
  }

  try {
    await changeOrderStatus(orderId, status)
  } catch (error) {
    const failure = apiFailure(error, `/admin/orders/${orderId}`, messages, [], t.errors)
    if (isApiError(error) && error.code === 'invalidStatusTransition') revalidatePath('/', 'layout')
    return failure
  }

  revalidatePath('/', 'layout')
  return { ok: true, notice: format(t.admin.orders.nowStatus, { status: t.orders.status[status] }) }
}
