import type { Metadata } from 'next'
import { Notice } from '@/components/admin/notice'
import { OrderFilters } from '@/components/admin/orders/order-filters'
import { OrderTable } from '@/components/admin/orders/order-table'
import { AdminPagination } from '@/components/admin/pagination'
import { getI18n } from '@/i18n/server'
import { loadAdminPage } from '@/lib/admin/load'
import { adminOrdersHref, parseAdminOrderQuery } from '@/lib/admin/orders/list-query'
import { getAdminOrders } from '@/lib/api/admin/orders'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return { title: t.admin.meta.orders }
}

interface OrdersPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

/**
 * Every order, newest first, with status, search and Cairo date filters kept in the address
 * (spec US5). The admin layout already allows admins only.
 */
export default async function AdminOrdersPage({ searchParams }: Readonly<OrdersPageProps>) {
  const { query, api, rangeMessage } = parseAdminOrderQuery(await searchParams)
  const [result, { t, format, plural }] = await Promise.all([
    loadAdminPage(adminOrdersHref(query), () => getAdminOrders(api)),
    getI18n(),
  ])
  const text = t.admin.orders

  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">{text.title}</h1>
      <OrderFilters query={query} />
      <Notice kind="alert">{rangeMessage && format(text.datesIgnored, { message: t.admin.dashboard.reversed })}</Notice>
      <p className="text-sm text-muted-foreground" role="status">
        {plural(text.count, result.totalCount)}
      </p>
      {result.items.length === 0 ? <p>{text.none}</p> : <OrderTable orders={result.items} />}
      <AdminPagination page={result.page} totalPages={result.totalPages} hrefFor={(page) => adminOrdersHref({ ...query, page })} />
    </section>
  )
}
