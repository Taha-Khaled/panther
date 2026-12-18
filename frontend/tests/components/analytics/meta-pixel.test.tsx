import { render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MetaPixelPageView, PixelEvent } from '@/components/analytics/meta-pixel'

let pathname = '/'
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => pathname,
}))

const fbq = vi.fn()

beforeEach(() => {
  fbq.mockReset()
  Object.assign(window, { fbq })
  sessionStorage.clear()
})

afterEach(() => {
  delete (window as { fbq?: unknown }).fbq
})

describe('MetaPixelPageView', () => {
  it('sends a PageView on load and on each new path', () => {
    pathname = '/'
    const { rerender } = render(<MetaPixelPageView />)
    expect(fbq).toHaveBeenCalledTimes(1)
    expect(fbq).toHaveBeenCalledWith('track', 'PageView', undefined)

    rerender(<MetaPixelPageView />)
    expect(fbq).toHaveBeenCalledTimes(1)

    pathname = '/products'
    rerender(<MetaPixelPageView />)
    expect(fbq).toHaveBeenCalledTimes(2)
  })
})

describe('PixelEvent', () => {
  it('sends the event once on render', () => {
    const { rerender } = render(<PixelEvent event="ViewContent" params={{ value: 1 }} />)
    rerender(<PixelEvent event="ViewContent" params={{ value: 1 }} />)
    expect(fbq).toHaveBeenCalledTimes(1)
    expect(fbq).toHaveBeenCalledWith('track', 'ViewContent', { value: 1 })
  })

  it('with once, skips an event already sent in this tab', () => {
    const { unmount } = render(<PixelEvent event="Purchase" eventId="order-7" once params={{ value: 3 }} />)
    unmount()
    render(<PixelEvent event="Purchase" eventId="order-7" once params={{ value: 3 }} />)
    expect(fbq).toHaveBeenCalledTimes(1)
    expect(fbq).toHaveBeenCalledWith('track', 'Purchase', { value: 3 }, { eventID: 'order-7' })
  })

  it('with once, still sends when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    render(<PixelEvent event="Purchase" eventId="order-8" once />)
    expect(fbq).toHaveBeenCalledTimes(1)
    vi.restoreAllMocks()
  })
})
