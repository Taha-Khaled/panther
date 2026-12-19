import { z } from 'zod'
import { type AdminValidation, EN_ADMIN, perLanguage } from '../i18n'

// Variant forms with the API's rules (specs/007-frontend-admin/data-model.md "Form models": New
// variant `colorId`, `sizeId`, `stock`; Stock edit `variantId`, `stock`, `version`). Used by the
// forms in the browser and again by the Server Actions, each with the messages of the admin's language.

export const MAX_STOCK = 10_000

const idSchema = z.number().int().min(1).max(2_147_483_647)

function build(m: AdminValidation) {
  const stock = z.number({ error: m.stockRequired }).int(m.stockWhole).min(0, m.stockRange).max(MAX_STOCK, m.stockRange)

  const newVariant = z.object({
    colorId: z.number({ error: m.chooseColor }).pipe(idSchema),
    sizeId: z.number({ error: m.chooseSize }).pipe(idSchema),
    stock,
  })

  const stockEdit = z.object({
    variantId: idSchema,
    stock,
    /** The version the page loaded, or the one a conflict returned. */
    version: z.string().min(1),
  })

  return { stock, newVariant, stockEdit }
}

/** The variant schemas with one language's messages (built once per dictionary). */
export const variantSchemas = perLanguage(build)

const english = variantSchemas(EN_ADMIN.validation)

export const stockSchema = english.stock
export const newVariantSchema = english.newVariant
export const stockEditSchema = english.stockEdit

export type NewVariantValues = z.infer<typeof newVariantSchema>
export const NEW_VARIANT_FIELDS: readonly (keyof NewVariantValues)[] = ['colorId', 'sizeId', 'stock']
