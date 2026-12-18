import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { OrderList } from '@/components/orders/order-list'
import { Button } from '@/components/ui/button'
import type { Dictionary } from '@/i18n/dictionaries/en'
import { getI18n } from '@/i18n/server'
import { isApiError } from '@/lib/api/errors'
import { getOrders } from '@/lib/api/orders'
import type { OrderSummary, PagedResult } from '@/lib/api/types'
import { getSession } from '@/lib/auth/session'
import { ordersPageHref, parseOrdersPage } from '@/lib/orders/orders-page'
import { firstParam } from '@/lib/search-params'

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.meta.orders }
}

const ORDERS_PATH = '/account/orders'

interface OrdersPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

/** A 401 means the session is no longer valid: clear it first, then log in and come back. */
async function loadOrders(page: number): Promise<PagedResult<OrderSummary>> {
  try {
    return await getOrders(page)
  } catch (error) {
    if (isApiError(error) && error.status === 401) {
      redirect(`/auth/session-ended?returnUrl=${encodeURIComponent(ordersPageHref(page))}`)
    }
    throw error
  }
}

function NoOrders({ t }: Readonly<{ t: Dictionary }>) {
  return (
    <div className="flex flex-col items-start gap-4 rounded-lg border p-6">
      <p>{t.orders.none}</p>
      <Button asChild>
        <Link href="/products">{t.orders.startShopping}</Link>
      </Button>
    </div>
  )
}

function PageBeyondLast({ t }: Readonly<{ t: Dictionary }>) {
  return (
    <div className="flex flex-col items-start gap-4 rounded-lg border p-6">
      <p>{t.orders.noneOnPage}</p>
      <Button asChild variant="outline">
        <Link href={ORDERS_PATH}>{t.common.backToFirstPage}</Link>
      </Button>
    </div>
  )
}

/** "My orders" (spec FR-029), 10 per page with the page kept in the address. */
export default async function OrdersPage({ searchParams }: Readonly<OrdersPageProps>) {
  const [query, session] = await Promise.all([searchParams, getSession()])
  const page = parseOrdersPage(firstParam(query.page))
  if (!session) redirect(`/login?returnUrl=${encodeURIComponent(ordersPageHref(page))}`)

  const [result, { t }] = await Promise.all([loadOrders(page), getI18n()])
  let content = <OrderList orders={result.items} page={page} totalPages={result.totalPages} />
  if (result.totalCount === 0) content = <NoOrders t={t} />
  else if (result.items.length === 0) content = <PageBeyondLast t={t} />

  return (
    <section className="mx-auto flex w-full max-w-4xl flex-col gap-6 py-6">
      <h1 className="text-2xl font-semibold">{t.orders.title}</h1>
      {content}
    </section>
  )
}
