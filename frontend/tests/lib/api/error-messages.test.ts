import { describe, expect, it } from 'vitest'
import { ar } from '@/i18n/dictionaries/ar'
import { friendlyMessage, GENERIC_ERROR_MESSAGE } from '@/lib/api/error-messages'

describe('friendlyMessage', () => {
  it('never reveals whether a phone number exists on login', () => {
    expect(friendlyMessage('invalidCredentials')).toBe('Phone number or password is incorrect.')
  })

  it('has a message for an existing phone number on registration', () => {
    expect(friendlyMessage('phoneAlreadyExists')).toBe('An account with this phone number already exists.')
  })

  it('has a message for an existing email on registration', () => {
    expect(friendlyMessage('emailAlreadyExists')).toBe('An account with this email already exists.')
  })

  it.each([
    ['cartEmpty', 'Your cart is empty.'],
    ['maxQuantityExceeded', 'You can buy at most 5 of each item.'],
    ['cartItemNotFound', 'This item is no longer in your cart.'],
    ['variantNotFound', 'This item is no longer available.'],
    ['orderNotFound', "We couldn't find that order."],
    ['insufficientStock', 'There is not enough stock for this item.'],
    ['cartFull', 'Your cart is full (30 different items).'],
    ['cartChanged', 'Some items in your cart changed.'],
    ['checkoutConflict', 'Please try again.'],
    ['orderCannotBeCancelled', 'This order can no longer be cancelled.'],
    ['orderConflict', 'Please try again.'],
  ])('has a shopping message for %s', (code, message) => {
    expect(friendlyMessage(code)).toBe(message)
  })

  it.each([
    ['slugAlreadyExists', 'This slug is already in use.'],
    ['productNotReady', 'Add at least one variant and one image before activating.'],
    ['variantAlreadyExists', 'This product already has that color and size.'],
    ['stockChanged', 'The stock changed since you opened this page.'],
    ['variantInUse', "This variant has been ordered, so it can't be deleted."],
    ['invalidImage', 'This file is not a JPEG, PNG or WebP image.'],
    ['imageNotFound', 'This image no longer exists.'],
    ['imageConflict', 'Please try again.'],
    ['categoryInUse', "This category still has products or subcategories, so it can't be deleted."],
    ['invalidStatusTransition', 'This order changed since you opened it.'],
  ])('has an admin message for %s', (code, message) => {
    expect(friendlyMessage(code)).toBe(message)
  })

  it.each(['internalError', 'unexpected', 'somethingNew'])('falls back to the generic message for %s', (code) => {
    expect(friendlyMessage(code)).toBe(GENERIC_ERROR_MESSAGE)
  })
})

describe('friendlyMessage in another language', () => {
  it('uses the given messages', () => {
    expect(friendlyMessage('invalidCredentials', ar.errors)).toBe('رقم الهاتف أو كلمة المرور غير صحيحة.')
    expect(friendlyMessage('somethingNew', ar.errors)).toBe(ar.errors.generic)
  })

  it('never takes a prototype property for a message', () => {
    expect(friendlyMessage('toString')).toBe(GENERIC_ERROR_MESSAGE)
    expect(friendlyMessage('constructor', ar.errors)).toBe(ar.errors.generic)
  })
})
