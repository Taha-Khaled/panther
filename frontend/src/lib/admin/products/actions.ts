'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { getI18n } from '@/i18n/server'
import { type AdminActionFailure, type AdminActionResult, type CodeMessages, invalidInput } from '@/lib/admin/action-result'
import { apiFailure } from '@/lib/admin/api-failure'
import { createProduct, setProductStatus, updateProduct } from '@/lib/api/admin/products'
import type { AdminProductDetails, ProductNotReadyDetails } from '@/lib/api/admin/types'
import { isApiError } from '@/lib/api/errors'
import { PRODUCT_FIELDS, productSchemaFor, toSaveProductInput } from './schema'

// Product details and status (specs/007-frontend-admin/contracts/server-actions.md "Products").
// Messages are in the admin's language.

const NEW_PRODUCT_PATH = '/admin/products/new'
const MAX_ID = 2_147_483_647

const idSchema = z.number().int().min(1).max(MAX_ID)
const statusSchema = z.object({ productId: idSchema, active: z.boolean() })

const editPath = (productId: number) => `/admin/products/${productId}`

async function text() {
  const { t } = await getI18n()
  const a = t.admin
  const messages: CodeMessages = {
    validationFailed: a.common.checkFields,
    slugAlreadyExists: { field: 'slug', message: a.productForm.slugTaken },
    productNotFound: a.common.productGone,
  }
  return { a, errors: t.errors, schema: productSchemaFor(a.validation), messages }
}

/** Creates the product (it starts inactive) and opens its edit page. */
export async function createProductAction(input: unknown): Promise<AdminActionFailure> {
  const { a, errors, schema, messages } = await text()
  const parsed = schema.safeParse(input)
  if (!parsed.success) return invalidInput(parsed.error, a.common.checkFields)

  let product: AdminProductDetails
  try {
    product = await createProduct(toSaveProductInput(parsed.data))
  } catch (error) {
    return apiFailure(error, NEW_PRODUCT_PATH, messages, PRODUCT_FIELDS, errors)
  }

  revalidatePath('/', 'layout')
  redirect(editPath(product.id))
}

/** Saves the details; an empty slug keeps the current one (research R1). */
export async function updateProductAction(productId: number, input: unknown): Promise<AdminActionResult> {
  const { a, errors, schema, messages } = await text()
  if (!idSchema.safeParse(productId).success) return { ok: false, message: errors.generic }
  const parsed = schema.safeParse(input)
  if (!parsed.success) return invalidInput(parsed.error, a.common.checkFields)

  try {
    await updateProduct(productId, toSaveProductInput(parsed.data))
  } catch (error) {
    return apiFailure(error, editPath(productId), messages, PRODUCT_FIELDS, errors)
  }

  revalidatePath('/', 'layout')
  return { ok: true }
}

/** Activates or deactivates; activation of a product without variants or images names what is missing. */
export async function setProductStatusAction(input: unknown): Promise<AdminActionResult> {
  const { a, errors, messages } = await text()
  const parsed = statusSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: errors.generic }
  const { productId, active } = parsed.data

  try {
    await setProductStatus(productId, active)
  } catch (error) {
    if (isApiError(error) && error.code === 'productNotReady') {
      const details = error.details as Partial<ProductNotReadyDetails> | undefined
      return { ok: false, message: a.status.notReady, missing: { variants: !details?.hasVariants, images: !details?.hasImages } }
    }
    return apiFailure(error, editPath(productId), messages, PRODUCT_FIELDS, errors)
  }

  revalidatePath('/', 'layout')
  return active ? { ok: true } : { ok: true, notice: a.status.deactivated }
}
