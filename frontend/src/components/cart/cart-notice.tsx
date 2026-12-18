'use client'

import { useT } from '@/i18n/client'
import type { CartNoticeKind } from '@/lib/cart/cart-notice'

/** The message for a redirect to /cart (`?notice=`); nothing without one. */
export function CartNotice({ notice }: Readonly<{ notice: CartNoticeKind | undefined }>) {
  const t = useT()
  if (!notice) return null
  return (
    <p role="status" className="rounded-md border bg-muted px-3 py-2 text-sm">
      {notice === 'empty' ? t.cart.noticeEmpty : t.cart.noticeUnavailable}
    </p>
  )
}
