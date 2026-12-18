// @vitest-environment node
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { login, logout, me, refresh, register } from '@/lib/api/auth'
import { createCookieJar, type CookieJar } from '../../helpers/cookie-jar'
import { authResponse, customerUser } from '../../fixtures/auth'
import { apiError } from '../../msw/handlers'
import { server } from '../../msw/server'

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))

const API = 'http://api.test'

function captureBody(path: string) {
  const bodies: unknown[] = []
  server.use(
    http.post(`${API}${path}`, async ({ request }) => {
      bodies.push(await request.json())
      return path.endsWith('logout') ? new HttpResponse(null, { status: 204 }) : HttpResponse.json({ ok: true })
    }),
  )
  return bodies
}

beforeEach(() => {
  jar = createCookieJar()
})

describe('auth API', () => {
  it('logs in by phone and returns the auth response', async () => {
    const bodies: unknown[] = []
    server.use(
      http.post(`${API}/api/auth/login`, async ({ request }) => {
        bodies.push(await request.json())
        return HttpResponse.json(authResponse(customerUser))
      }),
    )
    const result = await login({ phone: '01000000002', password: 'secret123' })
    expect(bodies).toEqual([{ phone: '01000000002', password: 'secret123' }])
    expect(result.user).toEqual(customerUser)
    expect(result.accessToken).toMatch(/\./)
  })

  it('surfaces invalidCredentials on login', async () => {
    server.use(http.post(`${API}/api/auth/login`, () => apiError(401, 'invalidCredentials', 'Invalid phone or password.')))
    await expect(login({ phone: '0100', password: 'wrong' })).rejects.toMatchObject({ code: 'invalidCredentials' })
  })

  it('registers with all four fields', async () => {
    const bodies = captureBody('/api/auth/register')
    const request = { fullName: 'New Person', phone: '+20100', email: 'new@example.com', password: 'abc12345' }
    await register(request)
    expect(bodies).toEqual([request])
  })

  it('registers without an email by sending null', async () => {
    const bodies = captureBody('/api/auth/register')
    await register({ fullName: 'New Person', phone: '+20100', email: null, password: 'abc12345' })
    expect(bodies).toEqual([{ fullName: 'New Person', phone: '+20100', email: null, password: 'abc12345' }])
  })

  it('surfaces phoneAlreadyExists on registration', async () => {
    server.use(http.post(`${API}/api/auth/register`, () => apiError(409, 'phoneAlreadyExists', 'Phone already exists.')))
    await expect(
      register({ fullName: 'A B', phone: '01000000002', email: null, password: 'abc12345' }),
    ).rejects.toMatchObject({ status: 409, code: 'phoneAlreadyExists' })
  })

  it('surfaces emailAlreadyExists on registration', async () => {
    server.use(
      http.post(`${API}/api/auth/register`, () => apiError(409, 'emailAlreadyExists', 'Email already exists.')),
    )
    await expect(
      register({ fullName: 'A B', email: 'customer@store.local', phone: '1', password: 'abc12345' }),
    ).rejects.toMatchObject({ status: 409, code: 'emailAlreadyExists' })
  })

  it('refreshes and logs out with the refresh token in the body', async () => {
    const refreshBodies = captureBody('/api/auth/refresh')
    const logoutBodies = captureBody('/api/auth/logout')
    await refresh('rt-1')
    await expect(logout('rt-2')).resolves.toBeUndefined()
    expect(refreshBodies).toEqual([{ refreshToken: 'rt-1' }])
    expect(logoutBodies).toEqual([{ refreshToken: 'rt-2' }])
  })

  it('loads the current user with the access token', async () => {
    jar = createCookieJar({ store_at: 'at-1' })
    await expect(me()).resolves.toEqual(customerUser)
  })

  it('fails me() with unauthorized when there is no access token', async () => {
    await expect(me()).rejects.toMatchObject({ status: 401, code: 'unauthorized' })
  })
})
