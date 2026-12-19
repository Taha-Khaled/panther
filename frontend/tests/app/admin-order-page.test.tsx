import { render, screen, within } from '@testing-library/react'
import { http } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AdminOrderPage, { generateMetadata } from '@/app/admin/orders/[id]/page'
import { writeSession } from '@/lib/auth/cookies'
import { adminOrder } from '../fixtures/admin'
import { adminUser, authResponse } from '../fixtures/auth'
import { createCookieJar, type CookieJar } from '../helpers/cookie-jar'
import { redirectTarget } from '../helpers/redirect'
import { setAdminOrders } from '../msw/admin'
import { apiError, callCount } from '../msw/handlers'
import { server } from '../msw/server'

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))
vi.mock('@/lib/admin/orders/actions', () => ({ changeOrderStatusAction: vi.fn() }))

const page = (id: string) => AdminOrderPage({ params: Promise.resolve({ id }) })

async function notFoundDigest(promise: Promise<unknown>) {
  await expect(promise).rejects.toMatchObject({ digest: expect.stringContaining('404') })
}

beforeEach(() => {
  jar = createCookieJar()
  writeSession(jar, authResponse(adminUser))
})

describe('admin order details page (US5)', () => {
  it('shows only the phone for a customer who has no email', async () => {
    setAdminOrders([adminOrder({ customer: { id: 3, fullName: 'Phone Only', email: null, phone: '+201000000003' } })])
    render(await page('8'))
    const customer = screen.getByRole('region', { name: 'Customer' })
    expect(within(customer).getAllByRole('paragraph', { hidden: true }).map((p) => p.textContent)).toEqual([
      'Phone Only',
      '+201000000003',
    ])
  })

  it('marks a guest order (no account) with a Guest badge and links to no customer profile', async () => {
    setAdminOrders([
      adminOrder({ isGuest: true, customer: { id: null, fullName: 'Guest Buyer', email: null, phone: '01001234567' } }),
    ])
    render(await page('8'))
    const customer = screen.getByRole('region', { name: 'Customer' })
    expect(within(customer).getByText('Guest Buyer')).toBeInTheDocument()
    expect(within(customer).getByText('Guest')).toBeInTheDocument()
    expect(within(customer).queryByRole('link')).toBeNull()
  })

  it('shows no Guest badge for a registered customer', async () => {
    setAdminOrders([adminOrder({ isGuest: false })])
    render(await page('8'))
    expect(within(screen.getByRole('region', { name: 'Customer' })).queryByText('Guest')).toBeNull()
  })

  it('shows the customer, shipping, snapshot items, EGP totals and Cairo dates (AC 10, AC 11)', async () => {
    setAdminOrders([
      adminOrder({
        status: 'Confirmed',
        createdAt: '2026-07-01T22:30:00Z',
        updatedAt: '2026-11-25T09:00:00Z',
        notes: 'Call before delivery.',
      }),
    ])
    render(await page('8'))
    expect((await generateMetadata()).title).toBe('Order details')
    expect(screen.getByRole('heading', { level: 1, name: 'Order ORD-0008' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'All orders' })).toHaveAttribute('href', '/admin/orders')

    // 22:30 UTC on 1 July is 01:30 on 2 July in Cairo (UTC+3); 09:00 UTC in November is 11:00 (UTC+2).
    expect(screen.getByText('2 Jul 2026, 01:30')).toHaveAttribute('dateTime', '2026-07-01T22:30:00Z')
    expect(screen.getByText('25 Nov 2026, 11:00')).toHaveAttribute('dateTime', '2026-11-25T09:00:00Z')

    const customer = screen.getByRole('region', { name: 'Customer' })
    expect(customer).toHaveTextContent('Demo Customer')
    expect(customer).toHaveTextContent('customer@store.local')
    expect(customer).toHaveTextContent('01000000002')
    const shipping = screen.getByRole('region', { name: 'Shipping to' })
    expect(shipping).toHaveTextContent('+201000000002')
    expect(shipping).toHaveTextContent('12 Tahrir Street, Downtown')
    expect(shipping).toHaveTextContent('Cairo')
    expect(shipping).toHaveTextContent('Notes: Call before delivery.')

    const items = screen.getByRole('region', { name: 'Items' })
    expect(items).toHaveTextContent('Classic Cotton T-Shirt')
    expect(items).toHaveTextContent('Black / L')
    expect(items).toHaveTextContent(/EGP\s?350\.00 × 2/)
    expect(items).toHaveTextContent(/EGP\s?700\.00/)
    expect(document.body).toHaveTextContent(/EGP\s?750\.00/)

    expect(within(screen.getByRole('region', { name: 'Actions' })).getAllByRole('button').map((b) => b.textContent)).toEqual(['Ship', 'Cancel'])
  })

  it('offers no action for a delivered order and leaves out empty notes', async () => {
    setAdminOrders([adminOrder({ status: 'Delivered' })])
    render(await page('8'))
    expect(within(screen.getByRole('region', { name: 'Actions' })).queryAllByRole('button')).toEqual([])
    expect(screen.getByRole('region', { name: 'Shipping to' })).not.toHaveTextContent('Notes')
  })

  it.each(['abc', '0', '-1', '08', '2147483648'])('shows 404 for the malformed id %j without calling the API', async (id) => {
    await notFoundDigest(page(id))
    expect(callCount('GET /api/admin/orders/:id')).toBe(0)
  })

  it('shows 404 for an unknown order', async () => {
    await notFoundDigest(page('12345'))
  })

  it('ends a session the API no longer accepts and comes back to the order', async () => {
    server.use(http.get('http://api.test/api/admin/orders/:id', () => apiError(401, 'unauthorized', 'Authentication is required.')))
    await expect(redirectTarget(page('8'))).resolves.toBe('/auth/session-ended?returnUrl=%2Fadmin%2Forders%2F8')
  })
})
