'use client'

import { Badge } from '@/components/ui/badge'
import { useI18n } from '@/i18n/client'

/** Marks an order placed without an account (guest checkout) next to the customer's name. */
export function GuestBadge() {
  const { t } = useI18n()
  return <Badge variant="outline">{t.admin.orders.guest}</Badge>
}
