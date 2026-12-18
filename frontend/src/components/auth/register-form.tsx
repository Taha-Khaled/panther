'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useMemo, useState, useTransition } from 'react'
import { useForm } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n/client'
import { registerAction } from '@/lib/auth/actions'
import { readGuestCart } from '@/lib/cart/guest-cart-store'
import { authSchemas, type RegisterField, type RegisterFormValues, type RegisterInput } from '@/lib/validation/auth-schemas'
import { applyActionFailure, FormError } from './action-failure'
import { FormField } from './form-field'

const FIELDS: readonly RegisterField[] = ['fullName', 'phone', 'email', 'password']

/**
 * Checked in the browser with the API's rules, then sent to the register Server Action.
 * Server errors (e.g. an existing phone number) land on their fields; the other values stay as typed.
 */
export function RegisterForm({ returnUrl }: Readonly<{ returnUrl?: string }>) {
  const [formError, setFormError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const t = useT()
  // Messages in the visitor's language; the Server Action checks again with the same rules.
  const schema = useMemo(() => authSchemas(t.validation).registerSchema, [t])
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<RegisterFormValues, unknown, RegisterInput>({
    resolver: zodResolver(schema),
    defaultValues: { fullName: '', phone: '', email: '', password: '' },
  })

  const onSubmit = handleSubmit((values) => {
    setFormError(null)
    startTransition(async () => {
      // The guest cart goes along so the action can merge it after login (006 FR-019).
      const result = await registerAction({ ...values, returnUrl, guestCart: readGuestCart() })
      if (result) setFormError(applyActionFailure(result, FIELDS, setError))
    })
  })

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <FormError message={formError} />
      <FormField id="register-name" label={t.auth.fullName} autoComplete="name" error={errors.fullName?.message} {...register('fullName')} />
      <FormField
        id="register-phone"
        label={t.auth.phone}
        type="tel"
        autoComplete="tel"
        inputMode="tel"
        dir="ltr"
        className="rtl:text-end"
        error={errors.phone?.message}
        {...register('phone')}
      />
      <FormField
        id="register-email"
        label={t.auth.emailOptional}
        type="email"
        dir="ltr"
        className="rtl:text-end"
        autoComplete="email"
        error={errors.email?.message}
        {...register('email')}
      />
      <FormField
        id="register-password"
        label={t.auth.password}
        type="password"
        autoComplete="new-password"
        error={errors.password?.message}
        {...register('password')}
      />
      <p className="-mt-2 text-xs text-muted-foreground">{t.auth.passwordHint}</p>
      <Button type="submit" disabled={pending}>
        {pending ? t.auth.creating : t.auth.create}
      </Button>
    </form>
  )
}
