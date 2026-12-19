import { render, screen } from '@testing-library/react'
import { http } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ShippingPage, { generateMetadata } from '@/app/admin/shipping/page'
import { writeSession } from '@/lib/auth/cookies'
import { adminUser, authResponse } from '../fixtures/auth'
import { createCookieJar, type CookieJar } from '../helpers/cookie-jar'
import { redirectTarget } from '../helpers/redirect'
import { apiError } from '../msw/handlers'
import { server } from '../msw/server'

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))
vi.mock('@/lib/admin/shipping/actions', () => ({ updateShippingFeeAction: vi.fn() }))

beforeEach(() => {
  jar = createCookieJar()
  writeSession(jar, authResponse(adminUser))
})

describe('admin shipping page', () => {
  it('lists the governorates with their fees', async () => {
    render(await ShippingPage())
    expect((await generateMetadata()).title).toBe('Shipping fees')
    expect(screen.getByRole('heading', { level: 1, name: 'Shipping fees' })).toBeInTheDocument()
    expect(screen.getByRole('spinbutton', { name: 'Shipping fee for Alexandria' })).toHaveValue(65)
  })

  it('ends a session the API no longer accepts and comes back here', async () => {
    server.use(http.get('http://api.test/api/admin/governorates', () => apiError(401, 'unauthorized', 'Authentication is required.')))
    await expect(redirectTarget(ShippingPage())).resolves.toBe('/auth/session-ended?returnUrl=%2Fadmin%2Fshipping')
  })
})
