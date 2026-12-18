import { z } from 'zod'
import type { SaveProductInput } from '@/lib/api/admin/types'
import { isSlug, MAX_SLUG_LENGTH, RESERVED_PRODUCT_SLUGS, slugify } from '../slugify'

// The product details form with the API's rules (specs/007-frontend-admin/data-model.md "Form
// models": Product `name`, `slug`, `description`, `price`, `compareAtPrice`, `categoryId`, `isFeatured`). Used by the
// form in the browser and again by the Server Actions. Field names are the API's, so its field
// errors land on the matching fields. Create and edit share the rules (research R1): an empty slug is
// sent as `null`, which the API generates on create and keeps on edit; the form says which.

export const MAX_PRICE = 1_000_000
const TWO_DECIMALS = /^\d+(\.\d{1,2})?$/

export const NAME_NEEDS_LETTER_MESSAGE = 'The name needs at least one letter or digit.'
export const SLUG_FORM_MESSAGE = 'Use lowercase letters and digits, with single hyphens between words.'
export const SLUG_RESERVED_MESSAGE = 'This slug is reserved. Choose another one.'
export const COMPARE_AT_PRICE_MESSAGE = 'Price before discount must be higher than the price.'

const money = (required: string, positive: string, label: string) =>
  z
    .number({ error: required })
    .positive(positive)
    .max(MAX_PRICE, `${label} must be at most 1,000,000.`)
    .refine((amount) => TWO_DECIMALS.test(String(amount)), `${label} can have at most 2 decimals.`)

const productFields = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Name is required.')
    .min(2, 'Name must be at least 2 characters.')
    .max(200, 'Name must be at most 200 characters.')
    .refine((name) => slugify(name) !== '', NAME_NEEDS_LETTER_MESSAGE),
  slug: z
    .string()
    .trim()
    .max(MAX_SLUG_LENGTH, `Slug must be at most ${MAX_SLUG_LENGTH} characters.`)
    .refine((slug) => slug === '' || isSlug(slug), SLUG_FORM_MESSAGE)
    .refine((slug) => !RESERVED_PRODUCT_SLUGS.includes(slug), SLUG_RESERVED_MESSAGE),
  description: z.string().trim().max(2000, 'Description must be at most 2000 characters.'),
  price: money('Enter a price.', 'Price must be more than 0.', 'Price'),
  /** The price before the discount; empty (null) means no discount. */
  compareAtPrice: money('Enter a valid price.', 'Price before discount must be more than 0.', 'Price before discount')
    .nullish()
    .transform((amount) => amount ?? null),
  categoryId: z.number({ error: 'Choose a category.' }).int().positive('Choose a category.'),
  isFeatured: z.boolean(),
})

/** A price before discount must be above the price (the API's rule), shown on its field. */
export const productSchema = productFields.refine(
  (product) => product.compareAtPrice === null || product.compareAtPrice > product.price,
  { path: ['compareAtPrice'], message: COMPARE_AT_PRICE_MESSAGE },
)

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
