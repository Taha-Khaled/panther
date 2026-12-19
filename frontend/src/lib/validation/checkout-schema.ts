import { z } from 'zod'
import { en } from '@/i18n/dictionaries/en'
import type { PlaceOrderInput } from '@/lib/api/types'
import { createPhoneSchema, type ValidationMessages } from './auth-schemas'

// Shipping details with the API's rules (003 FR-014; specs/006-frontend-shopping/data-model.md
// "Form models", Checkout). Used by the checkout form and again in the place-order Server Action,
// each with the messages of the visitor's language. Field names are the API's, so its field errors
// land on the matching fields.

function text(min: number, max: number, messages: { required: string; min: string; max: string }) {
  return z.string().trim().min(1, messages.required).min(min, messages.min).max(max, messages.max)
}

const MAX_ID = 2_147_483_647

function build(m: ValidationMessages) {
  return z.object({
    shippingName: text(2, 100, { required: m.fullNameRequired, min: m.fullNameMin, max: m.fullNameMax }),
    shippingPhone: createPhoneSchema(m),
    // The dropdown's value as a number (NaN when nothing is chosen); the API checks that it exists.
    governorateId: z
      .number({ error: m.governorateRequired })
      .int(m.governorateRequired)
      .min(1, m.governorateRequired)
      .max(MAX_ID, m.governorateRequired),
    addressLine: text(5, 300, { required: m.addressRequired, min: m.addressMin, max: m.addressMax }),
    notes: z.string().trim().max(500, m.notesMax),
  })
}

export type CheckoutSchema = ReturnType<typeof build>

const built = new WeakMap<ValidationMessages, CheckoutSchema>()

/** The checkout schema with the given messages (built once per dictionary). */
export function createCheckoutSchema(m: ValidationMessages): CheckoutSchema {
  let schema = built.get(m)
  if (!schema) {
    schema = build(m)
    built.set(m, schema)
  }
  return schema
}

/** The English schema. */
export const checkoutSchema = createCheckoutSchema(en.validation)

export type CheckoutInput = z.infer<typeof checkoutSchema>
export type CheckoutField = keyof CheckoutInput

export const CHECKOUT_FIELDS: readonly CheckoutField[] = ['shippingName', 'shippingPhone', 'governorateId', 'addressLine', 'notes']

/** The API body: notes are optional, so empty notes are left out (research R10). */
export function toPlaceOrderInput({ notes, ...shipping }: CheckoutInput): PlaceOrderInput {
  return notes ? { ...shipping, notes } : shipping
}
