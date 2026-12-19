'use client'

import { useState } from 'react'
import { CartLines } from '@/components/cart/cart-lines'
import { useT } from '@/i18n/client'
import type { Governorate } from '@/lib/api/types'
import type { CartLineView } from '@/lib/cart/cart-view'
import { shippingFeeOf } from '@/lib/orders/governorates'
import { CheckoutForm, type CheckoutSubmit } from './checkout-form'
import { CheckoutSummary } from './checkout-summary'

interface CheckoutViewProps {
  lines: readonly CartLineView[]
  /** Available lines only. */
  subtotal: number
  governorates: readonly Governorate[]
  defaultName: string
  /** The customer's place-order action when omitted. */
  submit?: CheckoutSubmit
  busy?: boolean
}

/**
 * The checkout form beside the read-only order. The summary follows the governorate chosen in the
 * form: its shipping fee and the total (subtotal + fee).
 */
export function CheckoutView({ lines, subtotal, governorates, defaultName, submit, busy }: Readonly<CheckoutViewProps>) {
  const t = useT()
  const [governorateId, setGovernorateId] = useState<number | null>(null)

  return (
    <div className="grid gap-8 md:grid-cols-[1fr_22rem]">
      <CheckoutForm
        defaultName={defaultName}
        governorates={governorates}
        onGovernorateChange={setGovernorateId}
        submit={submit}
        busy={busy}
      />
      <div className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">{t.checkout.yourOrder}</h2>
        <CartLines lines={lines} />
        <CheckoutSummary subtotal={subtotal} shippingFee={shippingFeeOf(governorates, governorateId)} />
      </div>
    </div>
  )
}
