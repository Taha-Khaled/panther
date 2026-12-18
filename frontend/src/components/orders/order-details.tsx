'use client'

import { CartSummary } from '@/components/cart/cart-summary'
import { useI18n } from '@/i18n/client'
import { interpolateNodes } from '@/i18n/format'
import type { OrderDetails as Order } from '@/lib/api/types'
import { CancelOrderButton } from './cancel-order-button'
import { OrderStatusBadge } from './order-status-badge'

interface OrderDetailsProps {
  order: Order
}

/**
 * One order as the API stored it (spec FR-030): items and prices are the snapshot taken at checkout,
 * never today's catalog (constitution V). Dates in Cairo time.
 */
export function OrderDetails({ order }: Readonly<OrderDetailsProps>) {
  const { t, money, date } = useI18n()
  return (
    <article className="flex flex-col gap-6" aria-labelledby="order-heading">
      <header className="flex flex-wrap items-center gap-3">
        <h1 id="order-heading" className="text-2xl font-semibold">
          {interpolateNodes(t.orders.orderTitle, { number: <bdi>{order.orderNumber}</bdi> })}
        </h1>
        <OrderStatusBadge status={order.status} />
      </header>

      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
        <dt className="text-muted-foreground">{t.orders.placed}</dt>
        <dd>{date(order.createdAt)}</dd>
        <dt className="text-muted-foreground">{t.orders.updated}</dt>
        <dd>{date(order.updatedAt)}</dd>
        <dt className="text-muted-foreground">{t.orders.payment}</dt>
        <dd>{t.orders.cashOnDelivery}</dd>
      </dl>

      <CancelOrderButton orderId={order.id} orderNumber={order.orderNumber} canCancel={order.canCancel} />

      <div className="grid gap-6 md:grid-cols-[1fr_20rem]">
        <section aria-labelledby="order-items" className="flex flex-col gap-3">
          <h2 id="order-items" className="text-lg font-semibold">
            {t.orders.items}
          </h2>
          <ul className="flex flex-col">
            {order.items.map((item) => (
              <li key={item.productVariantId} className="flex justify-between gap-4 border-b py-3 last:border-b-0">
                <div className="flex flex-col gap-0.5">
                  <span className="font-medium">{item.productName}</span>
                  <span className="text-sm text-muted-foreground">
                    {item.colorName} / {item.sizeName}
                  </span>
                  <span className="text-sm">
                    {money(item.unitPrice)} × {item.quantity}
                  </span>
                </div>
                <span className="font-semibold tabular-nums">{money(item.lineTotal)}</span>
              </li>
            ))}
          </ul>
        </section>

        <div className="flex flex-col gap-6">
          <CartSummary cart={{ subtotal: order.subtotal, shipping: { fee: order.shippingFee, total: order.total, canCheckout: false } }} />
          <section aria-labelledby="order-shipping" className="flex flex-col gap-1 text-sm">
            <h2 id="order-shipping" className="text-lg font-semibold">
              {t.orders.shippingTo}
            </h2>
            <p>{order.shippingName}</p>
            <p dir="ltr" className="rtl:text-end">
              {order.shippingPhone}
            </p>
            <p>{order.addressLine}</p>
            <p>{order.city}</p>
            {order.notes && (
              <p className="mt-2">
                <span className="text-muted-foreground">{t.orders.notes} </span>
                {order.notes}
              </p>
            )}
          </section>
        </div>
      </div>
    </article>
  )
}
