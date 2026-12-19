import type { I18n } from '@/i18n/format'
import { friendlyMessage } from '@/lib/api/error-messages'
import type { ApiError } from '@/lib/api/errors'
import { CHECKOUT_FIELDS, type CheckoutField } from '@/lib/validation/checkout-schema'
import { apiFieldErrors, type FieldErrors } from '@/lib/validation/field-errors'

// Shared by the customer and guest place-order actions (a 'use server' module may only export async
// functions, so this lives on its own).

export type CheckoutValidationFailure = { ok: false; fieldErrors: FieldErrors<CheckoutField> } | { ok: false; formError: string }

/**
 * A 400 `validationFailed` from the API: its messages on the form's fields, else one form message.
 * The API's field messages are English: in another language a translated one replaces them.
 */
export function checkoutValidationFailure(error: ApiError, i18n: I18n): CheckoutValidationFailure {
  const replacement = i18n.locale === 'en' ? undefined : i18n.t.validation.invalidField
  const fieldErrors = apiFieldErrors(error.fieldErrors, CHECKOUT_FIELDS, replacement)
  if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors }
  return { ok: false, formError: friendlyMessage(error.code, i18n.t.errors) }
}
