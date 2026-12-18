import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ar } from '@/i18n/dictionaries/ar'
import { en } from '@/i18n/dictionaries/en'
import { createI18n, interpolate, interpolateNodes, plural } from '@/i18n/format'

describe('interpolate', () => {
  it('fills placeholders and leaves unknown ones', () => {
    expect(interpolate('Page {page} of {total}', { page: 2, total: 5 })).toBe('Page 2 of 5')
    expect(interpolate('Hello {name}')).toBe('Hello {name}')
    expect(interpolate('{a}{a}', { a: 'x' })).toBe('xx')
  })
})

describe('interpolateNodes', () => {
  it('puts React nodes in place of placeholders', () => {
    const { container } = render(<p>{interpolateNodes('Order {number} is {state}', { number: <bdi>ORD-1</bdi> })}</p>)
    expect(container.innerHTML).toBe('<p>Order <bdi>ORD-1</bdi> is {state}</p>')
  })
})

describe('plural', () => {
  const products = ar.catalog.count

  it.each([
    [0, 'لا توجد منتجات'],
    [1, 'منتج واحد'],
    [2, 'منتجان'],
    [3, '3 منتجات'],
    [10, '10 منتجات'],
    [11, '11 منتجًا'],
    [99, '99 منتجًا'],
    [100, '100 منتج'],
    [101, '101 منتج'],
    [103, '103 منتجات'],
    [111, '111 منتجًا'],
  ])('Arabic: %i → %s', (count, expected) => {
    expect(plural('ar', products, count)).toBe(expected)
  })

  it.each([
    [0, '0 products'],
    [1, '1 product'],
    [2, '2 products'],
    [11, '11 products'],
  ])('English: %i → %s', (count, expected) => {
    expect(plural('en', en.catalog.count, count)).toBe(expected)
  })

  it('falls back to `other` for a missing form and fills extra variables', () => {
    expect(plural('ar', { one: 'one {count}', other: '{count} {thing}' }, 2, { thing: 'x' })).toBe('2 x')
  })
})

describe('createI18n', () => {
  it('formats money and dates in Arabic with Latin digits', () => {
    const i18n = createI18n('ar', ar)
    expect(i18n.dir).toBe('rtl')
    expect(i18n.money(650)).toBe('\u200f650.00\u00a0ج.م.\u200f')
    expect(i18n.date('2026-01-15T10:00:00Z')).toBe('15 يناير 2026 في 12:00 م')
    expect(i18n.format(i18n.t.common.pageOf, { page: 1, total: 3 })).toBe('صفحة 1 من 3')
  })

  it('keeps the English formats', () => {
    const i18n = createI18n('en', en)
    expect(i18n.dir).toBe('ltr')
    expect(i18n.money(650)).toBe('EGP\u00a0650.00')
    expect(i18n.date('2026-01-15T10:00:00Z')).toBe('15 Jan 2026, 12:00')
    expect(i18n.plural(en.orders.itemCount, 1)).toBe('1 item')
  })
})
