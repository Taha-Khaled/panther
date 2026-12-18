import type { AuthUser } from '@/lib/api/types'

// AuthResponse fixtures shaped like the 002 contract. Tokens are unsigned JWT-shaped strings whose
// payload carries `exp`; the store never verifies them (the API does).

const base64url = (value: string) => Buffer.from(value).toString('base64url')

export function fakeJwt(claims: Record<string, unknown>) {
  return `${base64url(JSON.stringify({ alg: 'none', typ: 'JWT' }))}.${base64url(JSON.stringify(claims))}.sig`
}

export const customerUser = {
  id: 2,
  fullName: 'Demo Customer',
  email: 'customer@store.local',
  phone: '01000000002',
  role: 'Customer' as const,
} satisfies AuthUser

export const adminUser = {
  id: 1,
  fullName: 'Store Admin',
  email: 'admin@store.local',
  phone: '01000000001',
  role: 'Admin' as const,
} satisfies AuthUser

/** A customer who registered without an email (email is optional). */
export const phoneOnlyCustomer = {
  id: 3,
  fullName: 'Phone Only',
  email: null,
  phone: '+201000000003',
  role: 'Customer' as const,
} satisfies AuthUser

type FixtureUser = AuthUser

interface AuthOptions {
  /** Seconds from now until the access token expires (negative = already expired). Default 900. */
  accessExpiresIn?: number
  /** Seconds from now until the refresh token expires. Default 7 days. */
  refreshExpiresIn?: number
  /** Refresh token value. Default `refresh-<user id>`. */
  refreshToken?: string
}

export function authResponse(user: FixtureUser = customerUser, options: AuthOptions = {}) {
  const now = Math.floor(Date.now() / 1000)
  const accessExp = now + (options.accessExpiresIn ?? 900)
  const refreshExp = now + (options.refreshExpiresIn ?? 7 * 24 * 3600)
  return {
    accessToken: fakeJwt({ sub: String(user.id), phone: user.phone, role: user.role, exp: accessExp }),
    accessTokenExpiresAt: new Date(accessExp * 1000).toISOString(),
    refreshToken: options.refreshToken ?? `refresh-${user.id}`,
    refreshTokenExpiresAt: new Date(refreshExp * 1000).toISOString(),
    user,
  }
}
