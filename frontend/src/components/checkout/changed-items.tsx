'use client'

import Link from 'next/link'
import { useI18n } from '@/i18n/client'
import type { I18n } from '@/i18n/format'
import type { CartLineStatus } from '@/lib/api/types'
import type { ChangedItem } from '@/lib/orders/actions'

function statusText(status: CartLineStatus, maxQuantity: number, { t, format }: I18n): string {
  if (status === 'unavailable') return t.checkout.changedUnavailable
  if (status === 'outOfStock' || maxQuantity === 0) return t.checkout.changedOutOfStock
  return format(t.checkout.changedOnly, { count: maxQuantity })
}

/**
 * What changed in the cart since the customer opened checkout (409 `cartChanged`, spec AC 7): nothing
 * was ordered and nothing charged; they fix the cart and try again. A guest's cart is fixed for them
 * (`adjusted`), so they can place the order again from here.
 */
export function ChangedItems({ items, adjusted = false }: Readonly<{ items: readonly ChangedItem[]; adjusted?: boolean }>) {
  const i18n = useI18n()
  const { t } = i18n
  return (
    <div role="alert" className="flex flex-col gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm">
      <p className="font-medium">{t.checkout.changedTitle}</p>
      {items.length > 0 && (
        <ul className="list-disc ps-5">
          {items.map((item, index) => {
            const details = [item.colorName, item.sizeName].filter(Boolean).join(' / ')
            return (
              // Items have no id of their own; the list never changes while it is shown.
              <li key={index}>
                {item.name}
                {details && ` (${details})`} — {statusText(item.status, item.maxQuantity, i18n)}
              </li>
            )
          })}
        </ul>
      )}
      {/* The guest cart was already changed to what can be bought: they can order again here. */}
      {adjusted && <p>{t.guestCheckout.cartAdjusted}</p>}
      <Link href="/cart" className="font-medium underline underline-offset-4">
        {t.checkout.reviewCart}
      </Link>
    </div>
  )
}
