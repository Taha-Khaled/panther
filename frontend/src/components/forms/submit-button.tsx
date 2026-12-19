'use client'

import type { ComponentProps } from 'react'
import { useFormStatus } from 'react-dom'
import { Button } from '@/components/ui/button'

/**
 * A submit button for a form whose `action` is a Server Action (e.g. log out): it shows a spinner
 * and is disabled while the form is being sent. Forms run by react-hook-form pass `loading` to
 * `Button` themselves.
 */
export function SubmitButton({ loading = false, ...props }: Readonly<ComponentProps<typeof Button>>) {
  const { pending } = useFormStatus()
  return <Button type="submit" loading={pending || loading} {...props} />
}
