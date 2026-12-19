'use client'

import { type FormEvent, useRef, useState, useTransition } from 'react'
import { StackedCell, StackedRow, StackedTable } from '@/components/admin/stacked-table'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useI18n } from '@/i18n/client'
import { updateShippingFeeAction } from '@/lib/admin/shipping/actions'
import { MAX_SHIPPING_FEE, readShippingFee } from '@/lib/admin/shipping/schema'
import type { Governorate } from '@/lib/api/types'
import { governorateName } from '@/lib/orders/governorates'

type Feedback = { kind: 'status' | 'alert'; text: string } | null

/** One governorate with its fee field and its own Save (one PUT per row). */
function FeeRow({ governorate }: Readonly<{ governorate: Governorate }>) {
  const { t, format, money, locale } = useI18n()
  const name = governorateName(governorate, locale)
  const [value, setValue] = useState(String(governorate.shippingFee))
  const [feedback, setFeedback] = useState<Feedback>(null)
  const [pending, startTransition] = useTransition()
  // Set synchronously, so a double click sends one request.
  const saving = useRef(false)
  const inputId = `shipping-fee-${governorate.id}`
  const messageId = `${inputId}-message`

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const reading = readShippingFee(value)
    if (!reading.ok) {
      setFeedback({ kind: 'alert', text: reading.reason === 'required' ? t.adminShipping.feeRequired : t.adminShipping.feeInvalid })
      return
    }
    if (saving.current) return
    saving.current = true
    setFeedback(null)
    startTransition(async () => {
      try {
        const result = await updateShippingFeeAction({ id: governorate.id, shippingFee: reading.fee })
        if (!result.ok) {
          setFeedback({ kind: 'alert', text: result.message })
          return
        }
        setValue(String(result.governorate.shippingFee))
        setFeedback({ kind: 'status', text: format(t.adminShipping.saved, { name, fee: money(result.governorate.shippingFee) }) })
      } finally {
        saving.current = false
      }
    })
  }

  return (
    <StackedRow>
      <StackedCell label={t.adminShipping.governorate}>
        <span className="font-medium">{name}</span>
      </StackedCell>
      <StackedCell label={t.adminShipping.fee}>
        <div className="flex flex-col gap-1">
          <form onSubmit={onSubmit} noValidate className="flex items-center gap-2" aria-label={format(t.adminShipping.feeFor, { name })}>
            <Input
              id={inputId}
              type="number"
              inputMode="decimal"
              min={0}
              max={MAX_SHIPPING_FEE}
              step="0.01"
              dir="ltr"
              className="w-28"
              aria-label={format(t.adminShipping.feeFor, { name })}
              aria-invalid={feedback?.kind === 'alert' ? true : undefined}
              aria-describedby={feedback ? messageId : undefined}
              value={value}
              onChange={(event) => setValue(event.target.value)}
            />
            <Button type="submit" variant="outline" size="sm" loading={pending} aria-label={format(t.adminShipping.saveFor, { name })}>
              {pending ? t.adminShipping.saving : t.adminShipping.save}
            </Button>
          </form>
          {feedback && (
            <p id={messageId} role={feedback.kind} className={feedback.kind === 'alert' ? 'text-sm text-destructive' : 'text-sm text-muted-foreground'}>
              {feedback.text}
            </p>
          )}
        </div>
      </StackedCell>
    </StackedRow>
  )
}

/** Every governorate with an editable shipping fee; each row is saved on its own. */
export function ShippingFees({ governorates }: Readonly<{ governorates: readonly Governorate[] }>) {
  const { t } = useI18n()
  if (governorates.length === 0) return <p className="text-muted-foreground">{t.adminShipping.empty}</p>
  return (
    <StackedTable label={t.adminShipping.title} columns={[t.adminShipping.governorate, t.adminShipping.fee]}>
      {governorates.map((governorate) => (
        <FeeRow key={governorate.id} governorate={governorate} />
      ))}
    </StackedTable>
  )
}
