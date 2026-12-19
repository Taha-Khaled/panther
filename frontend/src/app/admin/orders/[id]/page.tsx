import { ArrowLeft } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { AdminOrderDetails } from '@/components/admin/orders/admin-order-details'
import { getI18n } from '@/i18n/server'
import { parseId } from '@/lib/admin/id'
import { loadAdminPage } from '@/lib/admin/load'
import { getAdminOrder } from '@/lib/api/admin/orders'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return { title: t.admin.meta.order }
}

interface AdminOrderPageProps {
  params: Promise<{ id: string }>
}

/** One order with its status actions (spec US5). Malformed and unknown ids are 404s. */
export default async function AdminOrderPage({ params }: Readonly<AdminOrderPageProps>) {
  const id = parseId((await params).id)
  if (id === null) notFound()

  const [order, { t }] = await Promise.all([loadAdminPage(`/admin/orders/${id}`, () => getAdminOrder(id)), getI18n()])
  if (!order) notFound()

  return (
    <div className="flex flex-col gap-4">
      <Link href="/admin/orders" className="flex items-center gap-1 self-start text-sm text-muted-foreground hover:underline">
        <ArrowLeft aria-hidden="true" className="size-4 rtl:rotate-180" />
        {t.admin.common.backToOrders}
      </Link>
      <AdminOrderDetails order={order} />
    </div>
  )
}
