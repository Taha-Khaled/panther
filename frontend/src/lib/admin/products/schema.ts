import { z } from 'zod'
import { interpolate } from '@/i18n/format'
import type { SaveProductInput } from '@/lib/api/admin/types'
import { type AdminValidation, EN_ADMIN, perLanguage } from '../i18n'
import { isSlug, MAX_SLUG_LENGTH, RESERVED_PRODUCT_SLUGS, slugify } from '../slugify'

// The product details form with the API's rules (specs/007-frontend-admin/data-model.md "Form
// models": Product `name`, `slug`, `description`, `price`, `compareAtPrice`, `categoryId`, `isFeatured`). Used by the
// form in the browser and again by the Server Actions, each with the messages of the admin's
// language. Field names are the API's, so its field errors land on the matching fields. Create and
// edit share the rules (research R1): an empty slug is sent as `null`, which the API generates on
// create and keeps on edit; the form says which.

export const MAX_PRICE = 1_000_000
const MAX_NAME = 200
const TWO_DECIMALS = /^\d+(\.\d{1,2})?$/

interface MoneyMessages {
  required: string
  positive: string
  max: string
  decimals: string
}

const money = (m: MoneyMessages) =>
  z
    .number({ error: m.required })
    .positive(m.positive)
    .max(MAX_PRICE, m.max)
    .refine((amount) => TWO_DECIMALS.test(String(amount)), m.decimals)

function build(m: AdminValidation) {
  const productFields = z.object({
    name: z
      .string()
      .trim()
      .min(1, m.nameRequired)
      .min(2, m.nameMin)
      .max(MAX_NAME, interpolate(m.nameMax, { max: MAX_NAME }))
      .refine((name) => slugify(name) !== '', m.nameNeedsLetter),
    slug: z
      .string()
      .trim()
      .max(MAX_SLUG_LENGTH, interpolate(m.slugMax, { max: MAX_SLUG_LENGTH }))
      .refine((slug) => slug === '' || isSlug(slug), m.slugForm)
      .refine((slug) => !RESERVED_PRODUCT_SLUGS.includes(slug), m.slugReserved),
    description: z.string().trim().max(2000, m.descriptionMax),
    price: money({ required: m.priceRequired, positive: m.pricePositive, max: m.priceMax, decimals: m.priceDecimals }),
    /** The price before the discount; empty (null) means no discount. */
    compareAtPrice: money({ required: m.compareRequired, positive: m.comparePositive, max: m.compareMax, decimals: m.compareDecimals })
      .nullish()
      .transform((amount) => amount ?? null),
    categoryId: z.number({ error: m.chooseCategory }).int().positive(m.chooseCategory),
    isFeatured: z.boolean(),
  })

  /** A price before discount must be above the price (the API's rule), shown on its field. */
  return productFields.refine((product) => product.compareAtPrice === null || product.compareAtPrice > product.price, {
    path: ['compareAtPrice'],
    message: m.compareAbove,
  })
}

/** The product schema with one language's messages (built once per dictionary). */
export const productSchemaFor = perLanguage(build)

const m = EN_ADMIN.validation
export const NAME_NEEDS_LETTER_MESSAGE = m.nameNeedsLetter
export const SLUG_FORM_MESSAGE = m.slugForm
export const SLUG_RESERVED_MESSAGE = m.slugReserved
export const COMPARE_AT_PRICE_MESSAGE = m.compareAbove

/** The English schema. */
export const productSchema = productSchemaFor(m)

/** What the form holds (before trimming). */
export type ProductFormValues = z.input<typeof productSchema>
export type ProductField = keyof ProductFormValues

export const PRODUCT_FIELDS: readonly ProductField[] = [
  'name',
  'slug',
  'description',
  'price',
  'compareAtPrice',
  'categoryId',
  'isFeatured',
]

/** The API body: an empty slug is `null` (generated on create, kept on edit). */
export function toSaveProductInput(values: z.output<typeof productSchema>): SaveProductInput {
  return { ...values, slug: values.slug === '' ? null : values.slug }
}
