import { z } from 'zod'
import { interpolate } from '@/i18n/format'
import { type AdminValidation, EN_ADMIN, perLanguage } from '../i18n'
import { slugify } from '../slugify'

// Category forms with the API's rules (specs/007-frontend-admin/data-model.md "Form models":
// Category create `name`, `parentId`; Category rename `name`). Used by the forms in the browser and
// again by the Server Actions, each with the messages of the admin's language. Only top-level
// categories are offered as parents; the API checks it.

const MAX_NAME = 100

/** The category schemas with one language's messages (built once per dictionary). */
export const categorySchemas = perLanguage((m: AdminValidation) => {
  const name = z
    .string()
    .trim()
    .min(1, m.nameRequired)
    .min(2, m.nameMin)
    .max(MAX_NAME, interpolate(m.nameMax, { max: MAX_NAME }))
    .refine((value) => slugify(value) !== '', m.nameNeedsLetter)

  const create = z.object({
    name,
    /** Null for a top-level category. */
    parentId: z.number().int().positive(m.chooseParent).nullable(),
  })

  return { name, create, rename: z.object({ name }) }
})

const english = categorySchemas(EN_ADMIN.validation)

export const CATEGORY_NAME_NEEDS_LETTER_MESSAGE = EN_ADMIN.validation.nameNeedsLetter
export const categoryNameSchema = english.name
export const categoryCreateSchema = english.create
export const categoryRenameSchema = english.rename

export type CategoryCreateValues = z.input<typeof categoryCreateSchema>
export type CategoryRenameValues = z.input<typeof categoryRenameSchema>
