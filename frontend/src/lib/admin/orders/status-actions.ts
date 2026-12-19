import { interpolate } from '@/i18n/format'
import type { OrderStatus } from '@/lib/api/types'
import { type AdminText, EN_ADMIN } from '../i18n'

// The buttons that move an order on (specs/007-frontend-admin/data-model.md "Order status actions";
// research R9). Only the statuses the API allows next get a button. Pure; English by default.

export interface OrderStatusAction {
  status: OrderStatus
  label: string
  /** Set when the admin must confirm first. */
  confirmation?: string
}

type OrderText = AdminText['orders']

export function cancelConfirmation(orderNumber: string, m: OrderText = EN_ADMIN.orders): string {
  return interpolate(m.cancelConfirmation, { number: orderNumber })
}

/** One action per allowed next status, in the API's order; Pending is never a target. */
export function orderStatusActions(
  orderNumber: string,
  allowedNextStatuses: readonly OrderStatus[],
  m: OrderText = EN_ADMIN.orders,
): OrderStatusAction[] {
  const labels: Partial<Record<OrderStatus, string>> = m.moveTo
  return allowedNextStatuses.flatMap<OrderStatusAction>((status) => {
    const label = labels[status]
    if (!label) return []
    return status === 'Cancelled' ? [{ status, label, confirmation: cancelConfirmation(orderNumber, m) }] : [{ status, label }]
  })
}
