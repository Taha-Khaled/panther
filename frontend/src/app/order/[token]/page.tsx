import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { OrderDetails } from '@/components/orders/order-details'
import { PurchasePixel } from '@/components/orders/purchase-pixel'
import { Button } from '@/components/ui/button'
import { type I18n, interpolateNodes } from '@/i18n/format'
import { getI18n } from '@/i18n/server'
import { getGuestOrder } from '@/lib/api/orders'
import type { OrderDetails as Order } from '@/lib/api/types'
import { parseOrderToken } from '@/lib/orders/order-token'
import { firstParam } from '@/lib/search-params'

export async function generateMetadata(): Promise<Metadata> {
  // The address is the order's secret: never index it.
  return { title: (await getI18n()).t.meta.order, robots: { index: false, follow: false } }
}

interface GuestOrderPageProps {
  params: Promise<{ token: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

/** Shown right after a guest checkout (`?placed=1`). */
function ThankYou({ order, i18n: { t, format, money } }: Readonly<{ order: Order; i18n: I18n }>) {
  return (
    <section role="status" className="flex flex-col gap-3 rounded-lg border bg-muted p-5">
      <PurchasePixel order={order} />
      <p className="text-lg font-semibold">{interpolateNodes(t.orders.thankYou, { number: <bdi>{order.orderNumber}</bdi> })}</p>
      <p className="text-sm">{format(t.orders.payOnArrival, { amount: money(order.total) })}</p>
      <p className="text-sm">{t.guestCheckout.saveLink}</p>
      <div className="flex flex-wrap gap-2">
        <Button asChild>
          <Link href="/products">{t.common.keepShopping}</Link>
        </Button>
      </div>
    </section>
  )
}

/**
 * A guest order, opened by the secret token the API gave at checkout (no account, no login). The
 * order can be read here but not cancelled: that needs an account. Unknown tokens are a 404.
 */
export default async function GuestOrderPage({ params, searchParams }: Readonly<GuestOrderPageProps>) {
  const [{ token: rawToken }, query, i18n] = await Promise.all([params, searchParams, getI18n()])
  const token = parseOrderToken(rawToken)
  if (token === null) notFound()
  const order = await getGuestOrder(token)
  if (!order) notFound()
  const placed = firstParam(query.placed) === '1'

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6 py-6">
      {placed && <ThankYou order={order} i18n={i18n} />}
      <OrderDetails order={{ ...order, canCancel: false }} />
      {!placed && (
        <Link href="/products" className="text-sm underline underline-offset-4">
          {i18n.t.common.keepShopping}
        </Link>
      )}
    </section>
  )
}
