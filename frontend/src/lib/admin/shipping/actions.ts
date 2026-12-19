'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getI18n } from '@/i18n/server'
import { updateGovernorateFee } from '@/lib/api/admin/governorates'
import { friendlyMessage } from '@/lib/api/error-messages'
import { isApiError } from '@/lib/api/errors'
import type { Governorate } from '@/lib/api/types'
import { shippingFeeInputSchema } from './schema'

// Shipping fee per governorate (admin; `PUT /api/admin/governorates/{id}`). The input comes from the
// browser, so it is checked again here. Messages are in the admin's language.

const SHIPPING_PATH = '/admin/shipping'

export type ShippingFeeResult = { ok: true; governorate: Governorate } | { ok: false; message: string }

/** Saves one governorate's shipping fee; returns the saved governorate or what to show. */
export async function updateShippingFeeAction(input: unknown): Promise<ShippingFeeResult> {
  const { t } = await getI18n()
  const parsed = shippingFeeInputSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: t.adminShipping.feeInvalid }

  let governorate: Governorate
  try {
    governorate = await updateGovernorateFee(parsed.data.id, parsed.data.shippingFee)
  } catch (error) {
    if (!isApiError(error)) throw error
    if (error.status === 401) redirect(`/auth/session-ended?returnUrl=${encodeURIComponent(SHIPPING_PATH)}`)
    if (error.status === 404) return { ok: false, message: t.adminShipping.notFound }
    // The API's own field message is English: the form shows the rule in the admin's language.
    if (error.code === 'validationFailed') return { ok: false, message: t.adminShipping.feeInvalid }
    return { ok: false, message: friendlyMessage(error.code, t.errors) }
  }

  // The checkout reads the fees again on its next render.
  revalidatePath('/', 'layout')
  return { ok: true, governorate }
}
