import { z } from 'zod'
import { type Dictionary, en } from '@/i18n/dictionaries/en'

// Same rules as the API (002 FR-013 registration, FR-014 login; data-model.md "Form models").
// Used in the browser (react-hook-form) and again in the Server Actions, each with the messages of
// the visitor's language: the schemas are built from a dictionary's `validation` messages.

export type ValidationMessages = Dictionary['validation']

const emailFormat = z.email()

/** Phone as the API accepts it (002 FR-013, 003 FR-014): up to 20 ASCII digits with an optional leading +. */
export function createPhoneSchema(m: ValidationMessages) {
  return z
    .string()
    .trim()
    .min(1, m.phoneRequired)
    .max(20, m.phoneMax)
    .regex(/^\+?[0-9]+$/, m.phoneFormat)
}

function build(m: ValidationMessages) {
  /**
   * Optional email: blank, null (as the form sends it to the Server Action) or missing becomes null;
   * anything else is trimmed and must be a valid address of at most 256 characters.
   */
  const optionalEmail = z
    .string()
    .nullish()
    .transform((value) => value?.trim() || null)
    .refine((value) => value === null || value.length <= 256, m.emailMax)
    .refine((value) => value === null || emailFormat.safeParse(value).success, m.emailFormat)

  const phoneSchema = createPhoneSchema(m)

  const registerSchema = z.object({
    fullName: z.string().trim().min(2, m.fullNameMin).max(100, m.fullNameMax),
    phone: phoneSchema,
    email: optionalEmail,
    password: z
      .string()
      .min(8, m.passwordMin)
      .max(128, m.passwordMax)
      // Letters and digits of any script count, as in the API.
      .regex(/\p{L}/u, m.passwordLetter)
      .regex(/\p{Nd}/u, m.passwordDigit),
  })

  const loginSchema = z.object({
    phone: phoneSchema,
    password: z.string().min(1, m.passwordRequired).max(128, m.passwordMax),
  })

  return { phoneSchema, registerSchema, loginSchema }
}

export type AuthSchemas = ReturnType<typeof build>

const built = new WeakMap<ValidationMessages, AuthSchemas>()

/** The auth schemas with the given messages (built once per dictionary). */
export function authSchemas(m: ValidationMessages): AuthSchemas {
  let schemas = built.get(m)
  if (!schemas) {
    schemas = build(m)
    built.set(m, schemas)
  }
  return schemas
}

/** The English schemas. */
export const { phoneSchema, registerSchema, loginSchema } = authSchemas(en.validation)

export type RegisterInput = z.infer<typeof registerSchema>
/** What the register form holds before parsing (the email may still be blank). */
export type RegisterFormValues = z.input<typeof registerSchema>
export type LoginInput = z.infer<typeof loginSchema>
export type RegisterField = keyof RegisterInput
export type LoginField = keyof LoginInput
