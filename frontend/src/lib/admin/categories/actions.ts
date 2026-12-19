'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { getI18n } from '@/i18n/server'
import { type AdminActionResult, type CodeMessages, invalidInput } from '@/lib/admin/action-result'
import { apiFailure } from '@/lib/admin/api-failure'
import { isUrlId } from '@/lib/admin/id'
import { createCategory, deleteCategory, renameCategory } from '@/lib/api/admin/categories'
import { categorySchemas } from './schema'

// Categories (specs/007-frontend-admin/contracts/server-actions.md "Categories"). After a change the
// whole layout is revalidated, so the store's category menu shows it too. Messages are in the
// admin's language.

const CATEGORIES_PATH = '/admin/categories'

const categoryIdSchema = z.object({ categoryId: z.number().refine(isUrlId) })

async function text() {
  const { t, format } = await getI18n()
  const a = t.admin
  const schemas = categorySchemas(a.validation)
  const messages = {
    create: {
      validationFailed: a.common.checkFields,
      slugAlreadyExists: { message: a.categories.slugExists, field: 'name' },
    } satisfies CodeMessages,
    rename: {
      validationFailed: a.common.checkFields,
      categoryNotFound: a.categories.gone,
    } satisfies CodeMessages,
    delete: {
      categoryInUse: a.categories.inUse,
      categoryNotFound: a.categories.gone,
    } satisfies CodeMessages,
  }
  return { a, errors: t.errors, format, schemas, messages }
}

/** Creates a top-level category, or a child under a top-level one; the API makes the slug. */
export async function createCategoryAction(input: unknown): Promise<AdminActionResult> {
  const { a, errors, format, schemas, messages } = await text()
  const parsed = schemas.create.safeParse(input)
  if (!parsed.success) return invalidInput(parsed.error, a.common.checkFields)
  const { name, parentId } = parsed.data

  let slug: string
  try {
    slug = (await createCategory(name, parentId)).slug
  } catch (error) {
    return apiFailure(error, CATEGORIES_PATH, messages.create, ['name', 'parentId'], errors)
  }

  revalidatePath('/', 'layout')
  return { ok: true, notice: format(a.categories.created, { name, slug }) }
}

/** Renames a category; its slug and parent stay as they are. */
export async function renameCategoryAction(input: unknown): Promise<AdminActionResult> {
  const { a, errors, format, schemas, messages } = await text()
  const parsed = schemas.rename.extend(categoryIdSchema.shape).safeParse(input)
  if (!parsed.success) return invalidInput(parsed.error, a.common.checkFields)
  const { categoryId, name } = parsed.data

  let slug: string
  try {
    slug = (await renameCategory(categoryId, name)).slug
  } catch (error) {
    return apiFailure(error, CATEGORIES_PATH, messages.rename, ['name'], errors)
  }

  revalidatePath('/', 'layout')
  return { ok: true, notice: format(a.categories.renamed, { name, slug }) }
}

/** Deletes a category that has no products and no subcategories. */
export async function deleteCategoryAction(input: unknown): Promise<AdminActionResult> {
  const { errors, messages } = await text()
  const parsed = categoryIdSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: errors.generic }

  try {
    await deleteCategory(parsed.data.categoryId)
  } catch (error) {
    return apiFailure(error, CATEGORIES_PATH, messages.delete, [], errors)
  }

  revalidatePath('/', 'layout')
  return { ok: true }
}
