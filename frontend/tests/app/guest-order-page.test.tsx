import { render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import GuestOrderPage, { generateMetadata } from '@/app/order/[token]/page'
import type { GuestOrderDetails } from '@/lib/api/types'
import { orderDetails } from '../fixtures/orders'
import { createCookieJar, type CookieJar } from '../helpers/cookie-jar'
import { callCount } from '../msw/handlers'
import { setGuestOrders } from '../msw/governorates'
import { server } from '../msw/server'

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))

const TOKEN = 'guest-token-2001'
const guestOrder: GuestOrderDetails = {
  ...orderDetails({ id: 2001, orderNumber: 'ORD-2001', governorateId: 3, city: 'الإسكندرية', shippingFee: 65, total: 665 }),
  accessToken: TOKEN,
}

const page = (token: string, query: Record<string, string> = {}) =>
  GuestOrderPage({ params: Promise.resolve({ token }), searchParams: Promise.resolve(query) })

async function notFoundDigest(promise: Promise<unknown>) {
  await expect(promise).rejects.toMatchObject({ digest: expect.stringContaining('404') })
}

let fbq: ReturnType<typeof vi.fn>

beforeEach(() => {
  jar = createCookieJar()
  setGuestOrders([guestOrder])
  sessionStorage.clear()
  fbq = vi.fn()
  Object.assign(window, { fbq })
})

describe('guest order page', () => {
  it('shows the order without logging in, and no way to cancel it', async () => {
    render(await page(TOKEN))
    const metadata = await generateMetadata()
    expect(metadata.title).toBe('Order details')
    expect(metadata.robots).toEqual({ index: false, follow: false })
    expect(screen.getByRole('heading', { level: 1, name: 'Order ORD-2001' })).toBeInTheDocument()
    expect(screen.getByText('الإسكندرية')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancel order' })).not.toBeInTheDocument()
    expect(screen.queryByText(/Thank you/)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Keep shopping' })).toHaveAttribute('href', '/products')
    expect(fbq).not.toHaveBeenCalled()
  })

  it('thanks the guest after checkout, says to keep the link and sends one Purchase', async () => {
    render(await page(TOKEN, { placed: '1' }))
    const thanks = screen.getByRole('status')
    expect(thanks).toHaveTextContent('Thank you! Your order ORD-2001 has been placed.')
    expect(thanks).toHaveTextContent(/You'll pay EGP.665\.00 in cash when it arrives\./)
    expect(thanks).toHaveTextContent('Save the link to this page to check on your order later.')
    expect(screen.queryByRole('link', { name: 'See all orders' })).not.toBeInTheDocument()
    expect(fbq).toHaveBeenCalledWith('track', 'Purchase', expect.objectContaining({ value: 665, currency: 'EGP', num_items: 2 }), {
      eventID: 'order-2001',
    })
  })

  it.each(['short', 'has space here', 'bad/token!', 'x'.repeat(201)])('shows 404 for the malformed token %j without calling the API', async (token) => {
    await notFoundDigest(page(token))
    expect(callCount('GET /api/orders/guest/:token')).toBe(0)
  })

  it('shows 404 for an unknown token', async () => {
    await notFoundDigest(page('unknown-token-123'))
  })

  it('fails to the error page when the API fails', async () => {
    server.use(http.get('http://api.test/api/orders/guest/:token', () => HttpResponse.json({}, { status: 500 })))
    await expect(page(TOKEN)).rejects.toMatchObject({ code: 'unexpected' })
  })
})
