import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { PixelEvent } from '@/components/analytics/meta-pixel'
import { OrderDetails } from '@/components/orders/order-details'
import { Button } from '@/components/ui/button'
import { type I18n, interpolateNodes } from '@/i18n/format'
import { getI18n } from '@/i18n/server'
import { isApiError } from '@/lib/api/errors'
import { getOrder } from '@/lib/api/orders'
import type { OrderDetails as Order } from '@/lib/api/types'
import { getSession } from '@/lib/auth/session'
import { PIXEL_CURRENCY } from '@/lib/meta-pixel'
import { parseOrderId } from '@/lib/orders/order-id'
import { firstParam } from '@/lib/search-params'

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.meta.order }
}

interface OrderPageProps {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

/** The order, or the 404 page for a malformed, unknown or another customer's id (spec FR-030). */
async function loadOrder(rawId: string, path: string): Promise<Order> {
  const id = parseOrderId(rawId)
  if (id === null) notFound()
  let order: Order | null
  try {
    order = await getOrder(id)
  } catch (error) {
    if (isApiError(error) && error.status === 401) redirect(`/auth/session-ended?returnUrl=${encodeURIComponent(path)}`)
    throw error
  }
  if (!order) notFound()
  return order
}

/** Shown right after checkout (`?placed=1`, spec FR-028). */
function ThankYou({ order, i18n: { t, format, money } }: Readonly<{ order: Order; i18n: I18n }>) {
  return (
    <section role="status" className="flex flex-col gap-3 rounded-lg border bg-muted p-5">
      {/* Once per order in this tab, so reloading the thank-you page is not a second sale. */}
      <PixelEvent
        event="Purchase"
        eventId={`order-${order.id}`}
        once
        params={{
          value: order.total,
          currency: PIXEL_CURRENCY,
          content_type: 'product',
          num_items: order.items.reduce((units, item) => units + item.quantity, 0),
          contents: order.items.map((item) => ({ id: String(item.productVariantId), quantity: item.quantity, item_price: item.unitPrice })),
        }}
      />
      <p className="text-lg font-semibold">{interpolateNodes(t.orders.thankYou, { number: <bdi>{order.orderNumber}</bdi> })}</p>
      <p className="text-sm">{format(t.orders.payOnArrival, { amount: money(order.total) })}</p>
      <div className="flex flex-wrap gap-2">
        <Button asChild>
          <Link href="/products">{t.common.keepShopping}</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/account/orders">{t.orders.seeAll}</Link>
        </Button>
      </div>
    </section>
  )
}

export default async function OrderPage({ params, searchParams }: Readonly<OrderPageProps>) {
  const [{ id }, query, session] = await Promise.all([params, searchParams, getSession()])
  const path = `/account/orders/${id}`
  if (!session) redirect(`/login?returnUrl=${encodeURIComponent(path)}`)

  const [order, i18n] = await Promise.all([loadOrder(id, path), getI18n()])
  const placed = firstParam(query.placed) === '1'

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6 py-6">
      {placed && <ThankYou order={order} i18n={i18n} />}
      <OrderDetails order={order} />
      <Link href="/account/orders" className="text-sm underline underline-offset-4">
        {i18n.t.orders.allOrders}
      </Link>
    </section>
  )
}
