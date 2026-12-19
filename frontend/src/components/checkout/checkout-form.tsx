'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { type FormEvent, useMemo, useRef, useState, useTransition } from 'react'
import { useForm } from 'react-hook-form'
import { applyActionFailure, FormError } from '@/components/auth/action-failure'
import { FormField } from '@/components/auth/form-field'
import { NativeSelect } from '@/components/admin/native-select'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { useI18n } from '@/i18n/client'
import type { Governorate } from '@/lib/api/types'
import { type ChangedItem, placeOrderAction, type PlaceOrderFailure } from '@/lib/orders/actions'
import { governorateName } from '@/lib/orders/governorates'
import { CHECKOUT_FIELDS, type CheckoutInput, createCheckoutSchema } from '@/lib/validation/checkout-schema'
import { ChangedItems } from './changed-items'

/** Sends the checked details; resolves with what to show on failure, or nothing on success. */
export type CheckoutSubmit = (values: CheckoutInput) => Promise<PlaceOrderFailure | undefined | void>

interface CheckoutFormProps {
  defaultName: string
  governorates: readonly Governorate[]
  /** Called with the chosen governorate's id (null when none), for the live order summary. */
  onGovernorateChange?: (id: number | null) => void
  /** The customer's place-order Server Action by default; the guest checkout passes its own. */
  submit?: CheckoutSubmit
  /** Disables placing the order (e.g. while the guest cart is being checked again). */
  busy?: boolean
}

/**
 * Shipping details, checked in the browser with the API's rules, then sent to the place-order
 * Server Action. Only the name is prefilled (the shipping phone may differ from the account's).
 * Whatever was typed stays on every failure (spec FR-027).
 */
export function CheckoutForm({ defaultName, governorates, onGovernorateChange, submit = placeOrderAction, busy = false }: Readonly<CheckoutFormProps>) {
  const [formError, setFormError] = useState<string | null>(null)
  const [changed, setChanged] = useState<{ items: ChangedItem[]; adjusted: boolean } | null>(null)
  const [pending, startTransition] = useTransition()
  // Set synchronously, so a second click before React re-renders sends nothing (research R9).
  const submitting = useRef(false)
  const { t, locale } = useI18n()
  // Messages in the visitor's language; the Server Action checks again with the same rules.
  const schema = useMemo(() => createCheckoutSchema(t.validation), [t])
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CheckoutInput>({
    resolver: zodResolver(schema),
    defaultValues: { shippingName: defaultName, shippingPhone: '', addressLine: '', notes: '' },
  })

  const placeOrder = (values: CheckoutInput) => {
    if (submitting.current) return
    submitting.current = true
    setFormError(null)
    setChanged(null)
    startTransition(async () => {
      try {
        // On success the order's page opens and nothing is returned here.
        const result = await submit(values)
        if (!result) return
        if ('changedItems' in result) setChanged({ items: result.changedItems, adjusted: result.adjusted ?? false })
        else setFormError(applyActionFailure(result, CHECKOUT_FIELDS, setError))
      } finally {
        submitting.current = false
      }
    })
  }

  // handleSubmit is called in the event, so the ref is only ever read when the form is submitted.
  const onSubmit = (event: FormEvent<HTMLFormElement>) => handleSubmit(placeOrder)(event)

  const governorateError = errors.governorateId?.message
  const governorateField = register('governorateId', {
    valueAsNumber: true,
    onChange: (event: { target: { value: string } }) => onGovernorateChange?.(event.target.value ? Number(event.target.value) : null),
  })

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4" aria-label={t.checkout.form}>
      {changed && <ChangedItems items={changed.items} adjusted={changed.adjusted} />}
      <FormError message={formError} />
      <FormField
        id="checkout-name"
        label={t.checkout.fullName}
        autoComplete="name"
        error={errors.shippingName?.message}
        {...register('shippingName')}
      />
      <FormField
        id="checkout-phone"
        label={t.checkout.phone}
        type="tel"
        autoComplete="tel"
        dir="ltr"
        className="rtl:text-end"
        error={errors.shippingPhone?.message}
        {...register('shippingPhone')}
      />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="checkout-governorate">{t.governorates.label}</Label>
        <NativeSelect
          id="checkout-governorate"
          defaultValue=""
          className="h-9"
          aria-invalid={governorateError ? true : undefined}
          aria-describedby={governorateError ? 'checkout-governorate-error' : undefined}
          {...governorateField}
        >
          <option value="" disabled>
            {t.governorates.placeholder}
          </option>
          {governorates.map((governorate) => (
            <option key={governorate.id} value={governorate.id}>
              {governorateName(governorate, locale)}
            </option>
          ))}
        </NativeSelect>
        {governorateError && (
          <p id="checkout-governorate-error" className="text-sm text-destructive">
            {governorateError}
          </p>
        )}
      </div>
      <FormField
        id="checkout-address"
        label={t.checkout.address}
        autoComplete="street-address"
        error={errors.addressLine?.message}
        {...register('addressLine')}
      />
      <FormField id="checkout-notes" label={t.checkout.notes} error={errors.notes?.message} {...register('notes')} />
      <p className="text-sm text-muted-foreground">{t.checkout.payment}</p>
      <Button type="submit" size="lg" className="h-11" disabled={busy} loading={pending}>
        {pending ? t.checkout.placing : t.checkout.place}
      </Button>
    </form>
  )
}
