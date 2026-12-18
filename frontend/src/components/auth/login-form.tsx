'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useMemo, useState, useTransition } from 'react'
import { useForm } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n/client'
import { loginAction } from '@/lib/auth/actions'
import { readGuestCart } from '@/lib/cart/guest-cart-store'
import { authSchemas, type LoginField, type LoginInput } from '@/lib/validation/auth-schemas'
import { applyActionFailure, FormError } from './action-failure'
import { FormField } from './form-field'

const FIELDS: readonly LoginField[] = ['phone', 'password']

/** Checked in the browser with the API's rules, then sent to the login Server Action. */
export function LoginForm({ returnUrl }: Readonly<{ returnUrl?: string }>) {
  const [formError, setFormError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const t = useT()
  // Messages in the visitor's language; the Server Action checks again with the same rules.
  const schema = useMemo(() => authSchemas(t.validation).loginSchema, [t])
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<LoginInput>({ resolver: zodResolver(schema), defaultValues: { phone: '', password: '' } })

  const onSubmit = handleSubmit((values) => {
    setFormError(null)
    startTransition(async () => {
      // The guest cart goes along so the action can merge it after login (006 FR-019).
      const result = await loginAction({ ...values, returnUrl, guestCart: readGuestCart() })
      if (result) setFormError(applyActionFailure(result, FIELDS, setError))
    })
  })

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <FormError message={formError} />
      <FormField
        id="login-phone"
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
        id="login-password"
        label={t.auth.password}
        type="password"
        autoComplete="current-password"
        error={errors.password?.message}
        {...register('password')}
      />
      <Button type="submit" disabled={pending}>
        {pending ? t.auth.loggingIn : t.auth.logIn}
      </Button>
    </form>
  )
}
