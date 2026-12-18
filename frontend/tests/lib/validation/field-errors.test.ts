import { describe, expect, it } from 'vitest'
import { apiFieldErrors } from '@/lib/validation/field-errors'

describe('apiFieldErrors', () => {
  const source = { city: 'City is too short.', other: 'x' }

  it("keeps the API's messages for the form's fields", () => {
    expect(apiFieldErrors(source, ['city', 'notes'])).toEqual({ city: 'City is too short.' })
  })

  it('shows a translated message instead when one is given', () => {
    expect(apiFieldErrors(source, ['city', 'notes'], 'يرجى مراجعة هذا الحقل.')).toEqual({ city: 'يرجى مراجعة هذا الحقل.' })
  })
})
