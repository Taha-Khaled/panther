'use client'

import { Badge } from '@/components/ui/badge'
import { useT } from '@/i18n/client'
import type { OrderStatus } from '@/lib/api/types'
import { orderStatusVariant } from '@/lib/orders/status'

export function OrderStatusBadge({ status }: Readonly<{ status: OrderStatus }>) {
  const t = useT()
  return <Badge variant={orderStatusVariant(status)}>{t.orders.status[status]}</Badge>
}
