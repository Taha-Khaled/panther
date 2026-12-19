import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import CheckoutPage, { generateMetadata } from '@/app/checkout/page'
import { writeSession } from '@/lib/auth/cookies'
import { clearGuestCart } from '@/lib/cart/guest-cart-store'
import { adminUser, authResponse, customerUser } from '../fixtures/auth'
import { cartItem, RIBBED_TOP_WHITE_S, TSHIRT_BLACK_M } from '../fixtures/cart'
import { createCookieJar, type CookieJar } from '../helpers/cookie-jar'
import { redirectTarget } from '../helpers/redirect'
import { apiError } from '../msw/handlers'
import { server } from '../msw/server'
import { setServerCart } from '../msw/shopping'

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))
const router = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn() }))
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  useRouter: () => router,
}))

const summary = () => screen.getByRole('region', { name: 'Order summary' })
const valueOf = (term: string) => within(summary()).getByText(term, { selector: 'dt' }).nextSibling

beforeEach(() => {
  jar = createCookieJar()
  router.replace.mockReset()
  localStorage.clear()
  clearGuestCart()
})

describe('checkout page', () => {
  it('lets a visitor check out without logging in (guest checkout)', async () => {
    render(await CheckoutPage())
    expect(screen.getByRole('heading', { level: 1, name: 'Checkout' })).toBeInTheDocument()
    // The browser's cart is empty here, so the guest checkout sends the visitor back to the cart.
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/cart?notice=empty'))
  })

  it('sends an admin to /admin', async () => {
    writeSession(jar, authResponse(adminUser))
    await expect(redirectTarget(CheckoutPage())).resolves.toBe('/admin')
  })

  it('sends a customer with an empty cart to /cart with a message (AC 11)', async () => {
    writeSession(jar, authResponse(customerUser))
    await expect(redirectTarget(CheckoutPage())).resolves.toBe('/cart?notice=empty')
  })

  it('sends a cart that cannot be checked out to /cart with a message (FR-024)', async () => {
    writeSession(jar, authResponse(customerUser))
    setServerCart([cartItem(RIBBED_TOP_WHITE_S, 2), cartItem(TSHIRT_BLACK_M, 2)])
    await expect(redirectTarget(CheckoutPage())).resolves.toBe('/cart?notice=unavailable')
  })

  it('ends a session the API no longer accepts and comes back to /checkout', async () => {
    writeSession(jar, authResponse(customerUser))
    server.use(http.get('http://api.test/api/cart', () => apiError(401, 'unauthorized', 'Authentication is required.')))
    await expect(redirectTarget(CheckoutPage())).resolves.toBe('/auth/session-ended?returnUrl=%2Fcheckout')
  })

  it('fails to the error page when the governorates cannot be loaded', async () => {
    writeSession(jar, authResponse(customerUser))
    setServerCart([cartItem(RIBBED_TOP_WHITE_S, 2)])
    server.use(http.get('http://api.test/api/governorates', () => HttpResponse.json({}, { status: 500 })))
    await expect(CheckoutPage()).rejects.toBeDefined()
  })

  it('shows the read-only order and the form with the name prefilled; the fee follows the governorate (FR-025)', async () => {
    writeSession(jar, authResponse(customerUser))
    setServerCart([cartItem(RIBBED_TOP_WHITE_S, 2)])
    render(await CheckoutPage())
    expect((await generateMetadata()).title).toBe('Checkout')
    expect(screen.getByRole('heading', { level: 1, name: 'Checkout' })).toBeInTheDocument()
    expect(screen.getByText('Basic Ribbed Top')).toBeInTheDocument()
    expect(screen.getByText('Quantity: 2')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Remove/ })).not.toBeInTheDocument()
    expect(screen.getByLabelText('Full name')).toHaveValue('Demo Customer')
    expect(screen.getByText('Payment: cash on delivery. You pay when your order arrives.')).toBeInTheDocument()

    // Before a governorate is chosen: the subtotal, and a prompt instead of a fee or a total.
    expect(valueOf('Subtotal')).toHaveTextContent(/EGP.600\.00/)
    expect(valueOf('Shipping')).toHaveTextContent('Choose your governorate')
    expect(within(summary()).queryByText('Total')).not.toBeInTheDocument()

    await userEvent.selectOptions(screen.getByLabelText('Governorate'), 'Cairo')
    expect(valueOf('Shipping')).toHaveTextContent(/EGP.50\.00/)
    expect(valueOf('Total')).toHaveTextContent(/EGP.650\.00/)

    await userEvent.selectOptions(screen.getByLabelText('Governorate'), 'Aswan')
    expect(valueOf('Shipping')).toHaveTextContent(/EGP.120\.50/)
    expect(valueOf('Total')).toHaveTextContent(/EGP.720\.50/)
  })
})
