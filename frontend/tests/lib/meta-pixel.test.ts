import { afterEach, describe, expect, it, vi } from 'vitest'
import { metaPixelId, pixelBaseScript, trackPixel } from '@/lib/meta-pixel'

afterEach(() => {
  delete (window as { fbq?: unknown }).fbq
})

describe('metaPixelId', () => {
  it('accepts a numeric id, trimmed', () => {
    expect(metaPixelId(' 1234567890 ')).toBe('1234567890')
  })

  it.each([undefined, '', '   ', 'abc', '12;alert(1)'])('is off for %j', (value) => {
    expect(metaPixelId(value)).toBeNull()
  })
})

describe('pixelBaseScript', () => {
  it('loads fbevents.js and inits the id without a PageView', () => {
    const script = pixelBaseScript('42')
    expect(script).toContain('https://connect.facebook.net/en_US/fbevents.js')
    expect(script).toContain("fbq('init','42')")
    expect(script).not.toContain('PageView')
  })
})

describe('trackPixel', () => {
  it('does nothing without fbq', () => {
    expect(() => trackPixel('PageView')).not.toThrow()
  })

  it('sends the event and params', () => {
    const fbq = vi.fn()
    Object.assign(window, { fbq })
    trackPixel('ViewContent', { value: 5 })
    expect(fbq).toHaveBeenCalledWith('track', 'ViewContent', { value: 5 })
  })

  it('passes the dedup id', () => {
    const fbq = vi.fn()
    Object.assign(window, { fbq })
    trackPixel('Purchase', { value: 9 }, 'order-1')
    expect(fbq).toHaveBeenCalledWith('track', 'Purchase', { value: 9 }, { eventID: 'order-1' })
  })
})
