'use client'

import Link from 'next/link'
import { NativeSelect } from '@/components/admin/native-select'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useT } from '@/i18n/client'
import { type AdminOrderListQuery, ORDER_STATUSES } from '@/lib/admin/orders/list-query'

/**
 * The order list's filters as a plain GET form (research R11): submitting starts again at page 1.
 * The dates are Cairo calendar days; the server turns them into the API's UTC range.
 */
export function OrderFilters({ query }: Readonly<{ query: AdminOrderListQuery }>) {
  const t = useT()
  const text = t.admin.orders
  return (
    <form action="/admin/orders" method="get" aria-label={text.filters} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <div className="flex flex-col gap-1.5 lg:col-span-2">
        <Label htmlFor="filter-search">{t.admin.common.search}</Label>
        <Input id="filter-search" name="search" type="search" maxLength={100} defaultValue={query.search} placeholder={text.searchPlaceholder} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="filter-status">{t.admin.common.status}</Label>
        <NativeSelect id="filter-status" name="status" defaultValue={query.status ?? ''}>
          <option value="">{text.anyStatus}</option>
          {ORDER_STATUSES.map((status) => (
            <option key={status} value={status}>
              {t.orders.status[status]}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="filter-from">{text.placedFrom}</Label>
        <Input id="filter-from" name="from" type="date" defaultValue={query.from} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="filter-to">{text.placedTo}</Label>
        <Input id="filter-to" name="to" type="date" defaultValue={query.to} />
      </div>
      <div className="flex items-end gap-2">
        <Button type="submit">{t.admin.common.apply}</Button>
        <Button asChild variant="ghost">
          <Link href="/admin/orders">{t.admin.common.clear}</Link>
        </Button>
      </div>
    </form>
  )
}
