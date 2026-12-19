import { z } from 'zod'
import { type AdminValidation, EN_ADMIN, perLanguage } from '../i18n'

// Image changes with the API's rules (specs/007-frontend-admin/data-model.md "Form models": Image
// update `isMain`, `displayOrder`). Used by the image card in the browser and again by the action,
// each with the messages of the admin's language.

export const MAX_DISPLAY_ORDER = 1_000

function build(m: AdminValidation) {
  const displayOrder = z
    .number({ error: m.displayOrderRequired })
    .int(m.displayOrderWhole)
    .min(1, m.displayOrderRange)
    .max(MAX_DISPLAY_ORDER, m.displayOrderRange)

  /** One change at least: making the image main (unsetting is not offered) and/or a new order. */
  const update = z
    .object({
      isMain: z.literal(true).optional(),
      displayOrder: displayOrder.optional(),
    })
    .refine((change) => change.isMain !== undefined || change.displayOrder !== undefined, { message: m.chooseChange })

  return { displayOrder, update }
}

/** The image schemas with one language's messages (built once per dictionary). */
export const imageSchemas = perLanguage(build)

const english = imageSchemas(EN_ADMIN.validation)

export const displayOrderSchema = english.displayOrder
export const imageUpdateSchema = english.update

export type ImageUpdateValues = z.infer<typeof imageUpdateSchema>
