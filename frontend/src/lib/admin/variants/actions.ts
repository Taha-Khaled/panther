'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { getI18n } from '@/i18n/server'
import { type AdminActionResult, type CodeMessages, invalidInput } from '@/lib/admin/action-result'
import { apiFailure } from '@/lib/admin/api-failure'
import { isUrlId } from '@/lib/admin/id'
import { getAdminProduct } from '@/lib/api/admin/products'
import type { StockChangedDetails } from '@/lib/api/admin/types'
import { addVariant, deleteVariant, updateVariantStock } from '@/lib/api/admin/variants'
import { isApiError } from '@/lib/api/errors'
import { NEW_VARIANT_FIELDS, variantSchemas } from './schema'

// Variants and stock (specs/007-frontend-admin/contracts/server-actions.md "Variants"; research R7,
// R8). Each input also carries the product id: it names the page to come back to after a 401, so it
// must pass the same id rule as the address (`parseId`) before it is put in that path. Messages are
// in the admin's language.

const productIdSchema = z.object({ productId: z.number().refine(isUrlId) })

const editPath = (productId: number) => `/admin/products/${productId}`

function isStockChanged(details: unknown): details is StockChangedDetails {
  const value = details as Partial<StockChangedDetails> | undefined
  return typeof value?.stock === 'number' && typeof value.version === 'string'
}

async function text() {
  const { t, format } = await getI18n()
  const a = t.admin
  const schemas = variantSchemas(a.validation)
  const messages = {
    add: {
      validationFailed: a.common.checkFields,
      variantAlreadyExists: a.variants.alreadyExists,
      productNotFound: a.common.productGone,
    } satisfies CodeMessages,
    stock: {
      validationFailed: a.common.checkFields,
      variantNotFound: a.variants.gone,
    } satisfies CodeMessages,
    delete: {
      variantInUse: a.variants.inUse,
      stockChanged: a.common.tryAgain,
      variantNotFound: a.variants.gone,
      productNotFound: a.common.productGone,
    } satisfies CodeMessages,
  }
  return { a, errors: t.errors, format, schemas, messages }
}

/** Adds a color and size with its starting stock. */
export async function addVariantAction(input: unknown): Promise<AdminActionResult> {
  const { a, errors, schemas, messages } = await text()
  const parsed = schemas.newVariant.extend(productIdSchema.shape).safeParse(input)
  if (!parsed.success) return invalidInput(parsed.error, a.common.checkFields)
  const { productId, ...variant } = parsed.data

  try {
    await addVariant(productId, variant)
  } catch (error) {
    return apiFailure(error, editPath(productId), messages.add, NEW_VARIANT_FIELDS, errors)
  }

  revalidatePath('/', 'layout')
  return { ok: true }
}

/**
 * Saves the stock with the version the page loaded. When a sale changed it meanwhile, nothing is
 * saved: the result carries the current stock and version, so the admin can apply their number
 * again on purpose (FR-019, SC-003). Nothing is retried here.
 */
export async function updateStockAction(input: unknown): Promise<AdminActionResult> {
  const { a, errors, format, schemas, messages } = await text()
  const parsed = schemas.stockEdit.extend(productIdSchema.shape).safeParse(input)
  if (!parsed.success) return invalidInput(parsed.error, a.common.checkFields)
  const { productId, variantId, stock, version } = parsed.data

  try {
    await updateVariantStock(variantId, stock, version)
  } catch (error) {
    if (isApiError(error) && error.code === 'stockChanged' && isStockChanged(error.details)) {
      const current = error.details
      return {
        ok: false,
        message: format(a.variants.stockChanged, { stock: current.stock }),
        conflict: { currentStock: current.stock, version: current.version },
      }
    }
    return apiFailure(error, editPath(productId), messages.stock, ['stock'], errors)
  }

  revalidatePath('/', 'layout')
  return { ok: true }
}

/**
 * Deletes a variant. The API answers 204 without a body, so the product is read before and after
 * to tell the admin when its last variant took it out of the store (research R7).
 */
export async function deleteVariantAction(input: unknown): Promise<AdminActionResult> {
  const { a, errors, schemas, messages } = await text()
  const parsed = schemas.stockEdit.pick({ variantId: true }).extend(productIdSchema.shape).safeParse(input)
  if (!parsed.success) return { ok: false, message: errors.generic }
  const { productId, variantId } = parsed.data

  let deactivated: boolean
  try {
    const before = await getAdminProduct(productId)
    if (!before) return { ok: false, message: a.common.productGone }
    await deleteVariant(variantId)
    const after = await getAdminProduct(productId)
    deactivated = before.isActive && after?.isActive === false
  } catch (error) {
    return apiFailure(error, editPath(productId), messages.delete, [], errors)
  }

  revalidatePath('/', 'layout')
  return deactivated ? { ok: true, notice: a.variants.lastVariant } : { ok: true }
}
