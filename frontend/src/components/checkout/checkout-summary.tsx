'use client'

import { useI18n } from '@/i18n/client'

interface CheckoutSummaryProps {
  subtotal: number
  /** The chosen governorate's shipping fee; null until one is chosen. */
  shippingFee: number | null
}

/**
 * The order's money at checkout: the subtotal, then the shipping fee of the chosen governorate and
 * the total. Before a governorate is chosen it asks for one instead of showing a fee or a total.
 * The API computes the real amounts when the order is placed.
 */
export function CheckoutSummary({ subtotal, shippingFee }: Readonly<CheckoutSummaryProps>) {
  const { t, money } = useI18n()
  return (
    <section aria-label={t.cart.summary} className="flex flex-col gap-4 rounded-lg border p-5">
      <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-2">
        <dt>{t.cart.subtotal}</dt>
        <dd className="text-end tabular-nums">{money(subtotal)}</dd>
        <dt>{t.cart.shipping}</dt>
        {shippingFee === null ? (
          <dd className="text-end text-sm text-muted-foreground">{t.governorates.chooseForShipping}</dd>
        ) : (
          <dd className="text-end tabular-nums">{money(shippingFee)}</dd>
        )}
        {shippingFee !== null && (
          <>
            <dt className="font-semibold">{t.cart.total}</dt>
            <dd className="text-end font-semibold tabular-nums">{money(subtotal + shippingFee)}</dd>
          </>
        )}
      </dl>
    </section>
  )
}
