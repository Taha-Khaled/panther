// @vitest-environment node
import { http } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ar } from '@/i18n/dictionaries/ar'
import { createCategoryAction, deleteCategoryAction, renameCategoryAction } from '@/lib/admin/categories/actions'
import { deleteImageAction, updateImageAction } from '@/lib/admin/images/actions'
import { changeOrderStatusAction } from '@/lib/admin/orders/actions'
import { setProductStatusAction, updateProductAction } from '@/lib/admin/products/actions'
import { addVariantAction, deleteVariantAction, updateStockAction } from '@/lib/admin/variants/actions'
import { writeSession } from '@/lib/auth/cookies'
import { adminOrder } from '../fixtures/admin'
import { adminUser, authResponse } from '../fixtures/auth'
import { createCookieJar, type CookieJar } from '../helpers/cookie-jar'
import { setAdminOrders } from '../msw/admin'
import { apiError } from '../msw/handlers'
import { server } from '../msw/server'

// The admin's Server Actions answer in the admin's language (the `locale` cookie), in Egyptian Arabic.

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

const API = 'http://api.test'
const CHECK = 'راجع الخانات اللي متعلم عليها.'

beforeEach(() => {
  jar = createCookieJar({ locale: 'ar' })
  writeSession(jar, authResponse(adminUser))
})

describe('admin actions in Arabic', () => {
  it('checks category names again with Arabic messages', async () => {
    await expect(createCategoryAction({ name: ' ', parentId: null })).resolves.toEqual({
      ok: false,
      message: CHECK,
      fieldErrors: { name: 'اكتب الاسم.' },
    })
    await expect(renameCategoryAction({ categoryId: 1, name: '!!' })).resolves.toEqual({
      ok: false,
      message: CHECK,
      fieldErrors: { name: 'الاسم لازم يكون فيه حرف أو رقم واحد على الأقل.' },
    })
  })

  it('tells what happened in Arabic', async () => {
    const created = await createCategoryAction({ name: 'Jackets', parentId: null })
    expect(created).toEqual({ ok: true, notice: 'Jackets اتعمل بالرابط jackets.' })
    server.use(http.delete(`${API}/api/admin/categories/:id`, () => apiError(409, 'categoryInUse', 'In use.')))
    await expect(deleteCategoryAction({ categoryId: 1 })).resolves.toEqual({
      ok: false,
      message: 'القسم ده لسه فيه منتجات أو أقسام فرعية، فمينفعش يتمسح.',
    })
    await expect(deleteCategoryAction({ categoryId: 'x' })).resolves.toEqual({ ok: false, message: ar.errors.generic })
  })

  it('checks product details with Arabic messages and explains a product that is not ready', async () => {
    const result = await updateProductAction(1, { name: '', slug: 'Bad Slug', description: '', price: 0, categoryId: 4, isFeatured: false })
    expect(result).toMatchObject({
      ok: false,
      message: CHECK,
      fieldErrors: {
        name: 'اكتب الاسم.',
        slug: 'استخدم حروف إنجليزي صغيرة وأرقام، وبين كل كلمة والتانية شرطة واحدة.',
        price: 'السعر لازم يكون أكبر من 0.',
      },
    })
    server.use(
      http.patch(`${API}/api/admin/products/:id/status`, () =>
        apiError(409, 'productNotReady', 'Not ready.', undefined, { hasVariants: false, hasImages: true }),
      ),
    )
    await expect(setProductStatusAction({ productId: 1, active: true })).resolves.toMatchObject({
      ok: false,
      message: 'ضيف نوع واحد وصورة واحدة على الأقل قبل ما تشغله.',
    })
  })

  it('says the order status in Arabic', async () => {
    setAdminOrders([adminOrder({ status: 'Pending' })])
    await expect(changeOrderStatusAction({ orderId: 8, status: 'Confirmed' })).resolves.toEqual({
      ok: true,
      notice: `حالة الطلب بقت: ${ar.orders.status.Confirmed}.`,
    })
    await expect(changeOrderStatusAction({ orderId: 8, status: 'Nope' })).resolves.toEqual({ ok: false, message: ar.errors.generic })
  })

  it('checks variants and stock with Arabic messages', async () => {
    await expect(addVariantAction({ productId: 1, colorId: Number.NaN, sizeId: 2, stock: -1 })).resolves.toMatchObject({
      ok: false,
      message: CHECK,
      fieldErrors: { colorId: 'اختار لون.', stock: 'المخزون لازم يكون من 0 لـ 10,000.' },
    })
    server.use(
      http.put(`${API}/api/admin/variants/:id`, () => apiError(409, 'stockChanged', 'Changed.', undefined, { stock: 3, version: 'v2' })),
    )
    await expect(updateStockAction({ productId: 1, variantId: 12, stock: 5, version: 'v1' })).resolves.toEqual({
      ok: false,
      message: 'المخزون بقى 3 من ساعة ما فتحت الصفحة.',
      conflict: { currentStock: 3, version: 'v2' },
    })
    await expect(deleteVariantAction({ productId: 99, variantId: 11 })).resolves.toEqual({ ok: false, message: 'المنتج ده مبقاش موجود.' })
  })

  it('checks image changes with Arabic messages', async () => {
    await expect(updateImageAction({ productId: 1, imageId: 21, displayOrder: 0 })).resolves.toMatchObject({
      ok: false,
      fieldErrors: { displayOrder: 'الترتيب لازم يكون من 1 لـ 1,000.' },
    })
    await expect(deleteImageAction({ productId: 99, imageId: 21 })).resolves.toEqual({ ok: false, message: 'المنتج ده مبقاش موجود.' })
  })
})
