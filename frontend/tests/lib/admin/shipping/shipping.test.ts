// @vitest-environment node
import { http } from 'msw'
import { revalidatePath } from 'next/cache'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { updateShippingFeeAction } from '@/lib/admin/shipping/actions'
import { readShippingFee, shippingFeeInputSchema } from '@/lib/admin/shipping/schema'
import { writeSession } from '@/lib/auth/cookies'
import { adminUser, authResponse } from '../../../fixtures/auth'
import { createCookieJar, type CookieJar } from '../../../helpers/cookie-jar'
import { redirectTarget } from '../../../helpers/redirect'
import { apiError, callCount } from '../../../msw/handlers'
import { serverGovernorates } from '../../../msw/governorates'
import { server } from '../../../msw/server'

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))

const API = 'http://api.test'

describe('readShippingFee', () => {
  it.each([
    ['50', 50],
    [' 0 ', 0],
    ['120.5', 120.5],
    ['0.29', 0.29],
    ['100000', 100_000],
  ])('reads %j as %d', (text, fee) => {
    expect(readShippingFee(text)).toEqual({ ok: true, fee })
  })

  it('asks for a fee when the field is empty', () => {
    expect(readShippingFee('  ')).toEqual({ ok: false, reason: 'required' })
  })

  it.each(['-1', '100000.01', '12.345', 'abc', 'Infinity', '1e9'])('refuses %j', (text) => {
    expect(readShippingFee(text)).toEqual({ ok: false, reason: 'invalid' })
  })

  it('checks the governorate id of the action input', () => {
    expect(shippingFeeInputSchema.safeParse({ id: 1, shippingFee: 5 }).success).toBe(true)
    expect(shippingFeeInputSchema.safeParse({ id: 0, shippingFee: 5 }).success).toBe(false)
    expect(shippingFeeInputSchema.safeParse({ id: 1.5, shippingFee: 5 }).success).toBe(false)
  })
})

describe('updateShippingFeeAction', () => {
  beforeEach(() => {
    jar = createCookieJar()
    writeSession(jar, authResponse(adminUser))
    vi.mocked(revalidatePath).mockClear()
  })

  it('saves the fee, returns the saved governorate and refreshes the pages', async () => {
    await expect(updateShippingFeeAction({ id: 2, shippingFee: 70.25 })).resolves.toEqual({
      ok: true,
      governorate: { id: 2, nameEn: 'Giza', nameAr: 'الجيزة', shippingFee: 70.25 },
    })
    expect(serverGovernorates()[1].shippingFee).toBe(70.25)
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout')
  })

  it.each([null, { id: 2, shippingFee: -1 }, { id: 2, shippingFee: '50' }, { id: 0, shippingFee: 5 }])(
    'refuses %j without calling the API',
    async (input) => {
      await expect(updateShippingFeeAction(input)).resolves.toEqual({
        ok: false,
        message: 'The fee must be a number from 0 to 100,000 with at most 2 decimal places.',
      })
      expect(callCount('PUT /api/admin/governorates/:id')).toBe(0)
    },
  )

  it('says when the governorate no longer exists', async () => {
    await expect(updateShippingFeeAction({ id: 99, shippingFee: 5 })).resolves.toEqual({ ok: false, message: 'This governorate no longer exists.' })
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it("shows the fee rule for the API's validation error, in the admin's language", async () => {
    server.use(http.put(`${API}/api/admin/governorates/:id`, () => apiError(400, 'validationFailed', 'Invalid.', { shippingFee: ['Too high.'] })))
    await expect(updateShippingFeeAction({ id: 1, shippingFee: 5 })).resolves.toEqual({
      ok: false,
      message: 'The fee must be a number from 0 to 100,000 with at most 2 decimal places.',
    })
    jar.set('locale', 'ar')
    await expect(updateShippingFeeAction({ id: 1, shippingFee: 5 })).resolves.toEqual({
      ok: false,
      message: 'المصاريف لازم تكون رقم من 0 لحد 100,000 وبحد أقصى رقمين بعد العلامة.',
    })
  })

  it('shows the friendly message for other errors', async () => {
    server.use(http.put(`${API}/api/admin/governorates/:id`, () => apiError(403, 'forbidden', 'Forbidden.')))
    await expect(updateShippingFeeAction({ id: 1, shippingFee: 5 })).resolves.toEqual({ ok: false, message: "You don't have access to this page." })
  })

  it('ends a session the API no longer accepts and comes back to the shipping page', async () => {
    server.use(http.put(`${API}/api/admin/governorates/:id`, () => apiError(401, 'unauthorized', 'Authentication is required.')))
    await expect(redirectTarget(updateShippingFeeAction({ id: 1, shippingFee: 5 }))).resolves.toBe(
      '/auth/session-ended?returnUrl=%2Fadmin%2Fshipping',
    )
  })

  it("lets Next.js's internal errors through", async () => {
    const { DynamicServerError } = await import('next/dist/client/components/hooks-server-context')
    const signal = new DynamicServerError('dynamic')
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(signal)
    await expect(updateShippingFeeAction({ id: 1, shippingFee: 5 })).rejects.toBe(signal)
    fetchSpy.mockRestore()
  })
})
