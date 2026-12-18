// @vitest-environment node
import { http } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { loginAction, registerAction } from '@/lib/auth/actions'
import { writeSession } from '@/lib/auth/cookies'
import { addToCartAction, removeCartItemAction } from '@/lib/cart/actions'
import { cancelOrderAction, placeOrderAction } from '@/lib/orders/actions'
import { authResponse, customerUser } from '../fixtures/auth'
import { TSHIRT_BLACK_M, TSHIRT_WHITE_L } from '../fixtures/cart'
import { createCookieJar, type CookieJar } from '../helpers/cookie-jar'
import { apiError } from '../msw/handlers'
import { server } from '../msw/server'

// Server Actions answer in the visitor's language (the `locale` cookie).

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

const API = 'http://api.test'
const shipping = { shippingName: 'أحمد', shippingPhone: '+201000000002', city: 'القاهرة', addressLine: '12 شارع التحرير', notes: '' }

beforeEach(() => {
  jar = createCookieJar({ locale: 'ar' })
})

describe('auth actions in Arabic', () => {
  it('checks the fields again with Arabic messages', async () => {
    await expect(loginAction({ phone: '', password: '' })).resolves.toEqual({
      ok: false,
      fieldErrors: { phone: 'رقم الهاتف مطلوب.', password: 'كلمة المرور مطلوبة.' },
    })
    const result = await registerAction({ fullName: 'A', phone: '0100', email: 'not-an-email', password: 'abcdefgh' })
    expect(result.fieldErrors).toEqual({
      fullName: 'يجب ألا يقل الاسم بالكامل عن حرفين.',
      email: 'أدخل بريدًا إلكترونيًا صحيحًا.',
      password: 'يجب أن تحتوي كلمة المرور على رقم واحد على الأقل.',
    })
  })

  it('translates API errors', async () => {
    server.use(http.post(`${API}/api/auth/login`, () => apiError(401, 'invalidCredentials', 'Invalid credentials.')))
    await expect(loginAction({ phone: '0100', password: 'wrong123' })).resolves.toEqual({
      ok: false,
      formError: 'رقم الهاتف أو كلمة المرور غير صحيحة.',
    })
    server.use(http.post(`${API}/api/auth/register`, () => apiError(409, 'phoneAlreadyExists', 'Exists.')))
    await expect(registerAction({ fullName: 'أحمد علي', phone: '0100', email: '', password: 'abc12345' })).resolves.toEqual({
      ok: false,
      fieldErrors: { phone: 'يوجد حساب مسجل بهذا الرقم بالفعل.' },
    })
  })

  it("replaces the API's English field messages with an Arabic one", async () => {
    server.use(
      http.post(`${API}/api/auth/login`, () =>
        apiError(400, 'validationFailed', 'Invalid.', { password: ['Password is too long.'] }),
      ),
    )
    await expect(loginAction({ phone: '0100', password: 'abc12345' })).resolves.toEqual({
      ok: false,
      fieldErrors: { password: 'يرجى مراجعة هذا الحقل.' },
    })
  })
})

describe('cart actions in Arabic', () => {
  beforeEach(() => writeSession(jar, authResponse(customerUser)))

  it('explains stock limits in Arabic', async () => {
    await expect(addToCartAction({ variantId: TSHIRT_BLACK_M, quantity: 2 })).resolves.toEqual({
      ok: false,
      message: 'المتاح 1 فقط إجمالًا.',
    })
    await expect(addToCartAction({ variantId: TSHIRT_WHITE_L, quantity: 1 })).resolves.toEqual({
      ok: false,
      message: 'نفدت كمية هذا المقاس.',
    })
    server.use(http.post(`${API}/api/cart/items`, () => apiError(409, 'insufficientStock', 'Not enough stock.')))
    await expect(addToCartAction({ variantId: 1, quantity: 1 })).resolves.toEqual({
      ok: false,
      message: 'الكمية المتوفرة من هذا المنتج غير كافية.',
    })
  })

  it('refuses invalid input with the Arabic generic message', async () => {
    await expect(addToCartAction({ variantId: 'x' })).resolves.toEqual({ ok: false, message: 'حدث خطأ ما. حاول مرة أخرى.' })
    server.use(http.delete(`${API}/api/cart/items/:id`, () => apiError(500, 'internalError', 'Boom.')))
    await expect(removeCartItemAction({ itemId: 1 })).resolves.toEqual({ ok: false, message: 'حدث خطأ ما. حاول مرة أخرى.' })
  })
})

describe('order actions in Arabic', () => {
  beforeEach(() => writeSession(jar, authResponse(customerUser)))

  it('checks the shipping details again with Arabic messages', async () => {
    await expect(placeOrderAction({ ...shipping, city: '', addressLine: 'abc' })).resolves.toEqual({
      ok: false,
      fieldErrors: { city: 'المدينة مطلوبة.', addressLine: 'يجب ألا يقل العنوان عن 5 أحرف.' },
    })
  })

  it("replaces the API's field messages and names unknown changed items in Arabic", async () => {
    server.use(http.post(`${API}/api/orders`, () => apiError(400, 'validationFailed', 'Invalid.', { city: ['City is too short.'] })))
    await expect(placeOrderAction(shipping)).resolves.toEqual({ ok: false, fieldErrors: { city: 'يرجى مراجعة هذا الحقل.' } })

    server.use(
      http.post(`${API}/api/orders`, () =>
        apiError(409, 'cartChanged', 'Changed.', undefined, { items: [{ itemId: 999, variantId: 5, status: 'unavailable', maxQuantity: 0 }] }),
      ),
    )
    const result = await placeOrderAction(shipping)
    expect(result).toMatchObject({ changedItems: [{ name: 'منتج', status: 'unavailable' }] })

    server.use(http.post(`${API}/api/orders`, () => apiError(409, 'checkoutConflict', 'Conflict.')))
    await expect(placeOrderAction(shipping)).resolves.toEqual({ ok: false, formError: 'حاول مرة أخرى.' })
  })

  it('explains a failed cancellation in Arabic', async () => {
    await expect(cancelOrderAction({ orderId: 0 })).resolves.toEqual({ ok: false, message: 'حدث خطأ ما. حاول مرة أخرى.' })
    server.use(http.post(`${API}/api/orders/:id/cancel`, () => apiError(409, 'orderCannotBeCancelled', 'No.')))
    await expect(cancelOrderAction({ orderId: 5 })).resolves.toEqual({
      ok: false,
      message: 'لم يعد من الممكن إلغاء هذا الطلب.',
    })
  })
})
