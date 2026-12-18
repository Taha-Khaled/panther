'use client'

import type { ReactNode } from 'react'
import { useI18n } from '@/i18n/client'
import type { CartView } from '@/lib/cart/cart-view'

interface CartSummaryProps {
  cart: Pick<CartView, 'subtotal' | 'shipping'>
  /** The checkout action (a link or a button). */
  children?: ReactNode
}

/**
 * Subtotal of available lines; for a customer also the API's shipping fee and total. The guest
 * cart has no shipping block: the fee is a backend setting, never hard-coded here (spec FR-012).
 */
export function CartSummary({ cart, children }: Readonly<CartSummaryProps>) {
  const { t, money } = useI18n()
  return (
    <section aria-label={t.cart.summary} className="flex flex-col gap-4 rounded-lg border p-5">
      <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-2">
        <dt>{t.cart.subtotal}</dt>
        <dd className="text-end tabular-nums">{money(cart.subtotal)}</dd>
        {cart.shipping && (
          <>
            <dt>{t.cart.shipping}</dt>
            <dd className="text-end tabular-nums">{money(cart.shipping.fee)}</dd>
            <dt className="font-semibold">{t.cart.total}</dt>
            <dd className="text-end font-semibold tabular-nums">{money(cart.shipping.total)}</dd>
          </>
        )}
      </dl>
      {!cart.shipping && <p className="text-sm text-muted-foreground">{t.cart.shippingAtCheckout}</p>}
      {children}
    </section>
  )
}
