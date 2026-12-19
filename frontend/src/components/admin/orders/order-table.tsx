'use client'

import Link from 'next/link'
import { StackedCell, StackedRow, StackedTable } from '@/components/admin/stacked-table'
import { OrderStatusBadge } from '@/components/orders/order-status-badge'
import { useI18n } from '@/i18n/client'
import type { AdminOrderSummary } from '@/lib/api/admin/types'
import { GuestBadge } from './guest-badge'

function OrderRow({ order }: Readonly<{ order: AdminOrderSummary }>) {
  const { t, money, date } = useI18n()
  const text = t.admin.orders
  return (
    <StackedRow>
      <StackedCell label={text.order}>
        <Link href={`/admin/orders/${order.id}`} className="font-medium hover:underline">
          <bdi>{order.orderNumber}</bdi>
        </Link>
      </StackedCell>
      <StackedCell label={text.placed}>
        <time dateTime={order.createdAt}>{date(order.createdAt)}</time>
      </StackedCell>
      <StackedCell label={text.customer}>
        <span className="flex flex-col">
          <span className="flex flex-wrap items-center gap-2">
            <span>{order.customerName}</span>
            {order.isGuest && <GuestBadge />}
          </span>
          <bdi className="text-sm text-muted-foreground">{order.customerPhone}</bdi>
          {order.customerEmail && <bdi className="text-sm text-muted-foreground">{order.customerEmail}</bdi>}
        </span>
      </StackedCell>
      <StackedCell label={t.admin.common.status}>
        <OrderStatusBadge status={order.status} />
      </StackedCell>
      <StackedCell label={text.items}>
        <span className="tabular-nums">{order.itemCount}</span>
      </StackedCell>
      <StackedCell label={text.total}>
        <span className="tabular-nums">{money(order.total)}</span>
      </StackedCell>
    </StackedRow>
  )
}

/** The admin order list, newest first as the API returns it (spec US5). */
export function OrderTable({ orders }: Readonly<{ orders: AdminOrderSummary[] }>) {
  const t = useI18n().t
  const text = t.admin.orders
  const columns = [text.order, text.placed, text.customer, t.admin.common.status, text.items, text.total]
  return (
    <StackedTable label={text.title} columns={columns}>
      {orders.map((order) => (
        <OrderRow key={order.id} order={order} />
      ))}
    </StackedTable>
  )
}
