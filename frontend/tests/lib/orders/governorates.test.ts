import { describe, expect, it } from 'vitest'
import { governorateName, shippingFeeOf } from '@/lib/orders/governorates'
import { parseOrderToken } from '@/lib/orders/order-token'
import { ASWAN, governorates } from '../../fixtures/governorates'

describe('governorateName', () => {
  it('is Arabic for Arabic visitors and English otherwise', () => {
    expect(governorateName(ASWAN, 'ar')).toBe('أسوان')
    expect(governorateName(ASWAN, 'en')).toBe('Aswan')
  })
})

describe('shippingFeeOf', () => {
  it("is the chosen governorate's fee, or null when none (or an unknown one) is chosen", () => {
    expect(shippingFeeOf(governorates, 4)).toBe(120.5)
    expect(shippingFeeOf(governorates, null)).toBeNull()
    expect(shippingFeeOf(governorates, 99)).toBeNull()
  })
})

describe('parseOrderToken', () => {
  it.each(['guest-token-2001', 'AbC_123-xyz', 'a'.repeat(200)])('accepts %j', (token) => {
    expect(parseOrderToken(token)).toBe(token)
  })

  it.each(['', 'short', 'a'.repeat(201), 'has space', 'slash/inside', 'dot.dot.dot.'])('refuses %j', (token) => {
    expect(parseOrderToken(token)).toBeNull()
  })
})
