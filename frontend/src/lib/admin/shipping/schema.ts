import { z } from 'zod'
import { isUrlId } from '@/lib/admin/id'

// Shipping fee per governorate (admin). Pure: the fee form checks what was typed with
// `readShippingFee`; the Server Action checks its input again with `shippingFeeInputSchema`.

export const MAX_SHIPPING_FEE = 100_000

/** At most two decimal places (piastres), allowing for floating-point noise. */
function hasCents(value: number): boolean {
  const cents = value * 100
  return Math.abs(cents - Math.round(cents)) < 1e-6
}

// zod 4 numbers refuse NaN and ±Infinity by themselves.
export const shippingFeeSchema = z.number().min(0).max(MAX_SHIPPING_FEE).refine(hasCents)

export const shippingFeeInputSchema = z.object({
  id: z.number().refine(isUrlId),
  shippingFee: shippingFeeSchema,
})

export type ShippingFeeReading = { ok: true; fee: number } | { ok: false; reason: 'required' | 'invalid' }

/** The fee typed in the form: empty is `required`; not a number from 0 to 100,000 with cents is `invalid`. */
export function readShippingFee(text: string): ShippingFeeReading {
  const trimmed = text.trim()
  if (trimmed === '') return { ok: false, reason: 'required' }
  const parsed = shippingFeeSchema.safeParse(Number(trimmed))
  return parsed.success ? { ok: true, fee: parsed.data } : { ok: false, reason: 'invalid' }
}
