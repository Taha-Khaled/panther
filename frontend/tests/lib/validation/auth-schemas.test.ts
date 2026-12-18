import { describe, expect, it } from 'vitest'
import { ar } from '@/i18n/dictionaries/ar'
import { en } from '@/i18n/dictionaries/en'
import { authSchemas, loginSchema, registerSchema } from '@/lib/validation/auth-schemas'
import { zodFieldErrors } from '@/lib/validation/field-errors'

const valid = { fullName: 'Nour Ali', email: 'nour@example.com', phone: '+20100123', password: 'secret123' }

function registerErrors(change: Partial<Record<keyof typeof valid, string | null>>) {
  const result = registerSchema.safeParse({ ...valid, ...change })
  if (result.success) return {}
  const errors: Record<string, string> = {}
  for (const issue of result.error.issues) errors[String(issue.path[0])] ??= issue.message
  return errors
}

describe('registerSchema', () => {
  it('accepts valid details and trims text fields', () => {
    expect(registerSchema.parse({ ...valid, fullName: '  Nour Ali ', email: ' nour@example.com ', phone: ' 0100 ' })).toEqual({
      ...valid,
      phone: '0100',
    })
  })

  it.each([
    ['empty', ''],
    ['blank', '   '],
    ['null', null],
    ['missing', undefined],
  ])('makes an %s email null (email is optional)', (_case, email) => {
    expect(registerSchema.parse({ ...valid, email })).toEqual({ ...valid, email: null })
  })

  it.each([
    ['fullName', 'A', 'Full name must be at least 2 characters.'],
    ['fullName', '   ', 'Full name must be at least 2 characters.'],
    ['fullName', 'x'.repeat(101), 'Full name must be at most 100 characters.'],
    ['email', 'not-an-email', 'Enter a valid email address.'],
    ['email', `${'a'.repeat(251)}@x.com`, 'Email must be at most 256 characters.'],
    ['email', 'a@b', 'Enter a valid email address.'],
    ['phone', '', 'Phone is required.'],
    ['phone', '20a', 'Phone must contain digits 0-9 only, with an optional leading +.'],
    ['phone', '++20', 'Phone must contain digits 0-9 only, with an optional leading +.'],
    ['phone', '20+1', 'Phone must contain digits 0-9 only, with an optional leading +.'],
    ['phone', '٠١٢٣', 'Phone must contain digits 0-9 only, with an optional leading +.'],
    ['phone', '1'.repeat(21), 'Phone must be at most 20 characters.'],
    ['password', 'abc1234', 'Password must be at least 8 characters.'],
    ['password', `a1${'x'.repeat(127)}`, 'Password must be at most 128 characters.'],
    ['password', '12345678', 'Password must contain at least one letter.'],
    ['password', 'abcdefgh', 'Password must contain at least one digit.'],
  ] as const)('rejects %s %j', (field, value, message) => {
    expect(registerErrors({ [field]: value })[field]).toBe(message)
  })

  it.each([
    ['2 and 100 characters of full name', { fullName: 'Al' }],
    ['100-character full name', { fullName: 'x'.repeat(100) }],
    ['20-digit phone with +', { phone: `+${'1'.repeat(19)}` }],
    ['256-character email', { email: `${'a'.repeat(250)}@x.com` }],
    ['8-character password', { password: 'abcdefg1' }],
    ['128-character password', { password: `a1${'x'.repeat(126)}` }],
    ['letters and digits of another script', { password: 'كلمةسر٣٤٥' }],
  ])('accepts the boundary case: %s', (_case, change) => {
    expect(registerErrors(change)).toEqual({})
  })
})

describe('loginSchema', () => {
  it('takes a phone and password (no registration password rules) and trims the phone', () => {
    expect(loginSchema.parse({ phone: ' 01000000002 ', password: 'x' })).toEqual({ phone: '01000000002', password: 'x' })
  })

  it('requires phone and password', () => {
    const result = loginSchema.safeParse({ phone: ' ', password: '' })
    expect(result.success).toBe(false)
    const first = new Map<unknown, string>()
    for (const issue of result.error?.issues ?? []) if (!first.has(issue.path[0])) first.set(issue.path[0], issue.message)
    expect(Object.fromEntries(first)).toEqual({ phone: 'Phone is required.', password: 'Password is required.' })
  })

  it.each([
    ['customer@store.local', 'Phone must contain digits 0-9 only, with an optional leading +.'],
    ['0100 000', 'Phone must contain digits 0-9 only, with an optional leading +.'],
    ['1'.repeat(21), 'Phone must be at most 20 characters.'],
  ])('applies the phone rule to %j', (phone, message) => {
    expect(loginSchema.safeParse({ phone, password: 'x' }).error?.issues[0].message).toBe(message)
  })

  it('limits the password to 128 characters', () => {
    expect(loginSchema.safeParse({ phone: '0100', password: 'x'.repeat(128) }).success).toBe(true)
    expect(loginSchema.safeParse({ phone: '0100', password: 'x'.repeat(129) }).success).toBe(false)
  })
})

describe('authSchemas', () => {
  it('uses the messages of the given language', () => {
    const { loginSchema: arabicLogin, phoneSchema: arabicPhone } = authSchemas(ar.validation)
    const result = arabicLogin.safeParse({ phone: '', password: '' })
    expect(zodFieldErrors(result.error!)).toEqual({ phone: 'رقم الهاتف مطلوب.', password: 'كلمة المرور مطلوبة.' })
    expect(arabicPhone.safeParse('1'.repeat(21)).error?.issues[0].message).toBe('يجب ألا يزيد رقم الهاتف عن 20 رقمًا.')
  })

  it('builds each language once, English being the default schemas', () => {
    expect(authSchemas(ar.validation)).toBe(authSchemas(ar.validation))
    expect(authSchemas(en.validation).loginSchema).toBe(loginSchema)
  })
})
