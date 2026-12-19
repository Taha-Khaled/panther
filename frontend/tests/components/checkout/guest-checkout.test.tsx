import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GuestCheckout } from '@/components/checkout/guest-checkout'
import { addToGuestCart, clearGuestCart, readGuestCart } from '@/lib/cart/guest-cart-store'
import { GRAPHIC_TEE_BLACK_S, TSHIRT_BLACK_M } from '../../fixtures/cart'
import { governorates } from '../../fixtures/governorates'
import { createCookieJar, type CookieJar } from '../../helpers/cookie-jar'
import { renderWithI18n } from '../../helpers/i18n'
import { apiError, callCount } from '../../msw/handlers'
import { guestOrders } from '../../msw/governorates'
import { server } from '../../msw/server'

// The visitor's cart is resolved and the order placed by the real Server Actions, against the MSW
// fake of the API.

let jar: CookieJar
vi.mock('next/headers', () => ({ cookies: async () => jar }))
const router = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }))
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  useRouter: () => router,
}))

const API = 'http://api.test'
const TEE = { variantId: GRAPHIC_TEE_BLACK_S, slug: 'graphic-oversized-tee', quantity: 2 }
const TSHIRT = { variantId: TSHIRT_BLACK_M, slug: 'classic-cotton-t-shirt', quantity: 1 }

const summary = () => screen.getByRole('region', { name: 'Order summary' })
const valueOf = (term: string) => within(summary()).getByText(term, { selector: 'dt' }).nextSibling
const placeOrder = () => screen.getByRole('button', { name: /Place order|Placing your order/ })

async function fillForm() {
  await userEvent.type(screen.getByLabelText('Full name'), 'Guest Buyer')
  await userEvent.type(screen.getByLabelText('Phone'), '01001234567')
  await userEvent.selectOptions(screen.getByLabelText('Governorate'), 'Alexandria')
  await userEvent.type(screen.getByLabelText('Address'), '5 Corniche Road')
}

let fbq: ReturnType<typeof vi.fn>

beforeEach(() => {
  jar = createCookieJar()
  localStorage.clear()
  clearGuestCart()
  router.replace.mockReset()
  fbq = vi.fn()
  Object.assign(window, { fbq })
})

describe('GuestCheckout', () => {
  it('shows the resolved order, an empty name and the governorate prompt; the fee follows the choice', async () => {
    addToGuestCart(TEE, 5)
    renderWithI18n(<GuestCheckout governorates={governorates} />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading your order…')
    expect(await screen.findByText('Graphic Oversized Tee')).toBeInTheDocument()
    expect(screen.getByLabelText('Full name')).toHaveValue('')
    expect(valueOf('Subtotal')).toHaveTextContent(/EGP.900\.00/)
    expect(valueOf('Shipping')).toHaveTextContent('Choose your governorate')
    await userEvent.selectOptions(screen.getByLabelText('Governorate'), 'Giza')
    expect(valueOf('Total')).toHaveTextContent(/EGP.955\.00/)
    expect(fbq).toHaveBeenCalledWith('track', 'InitiateCheckout', { value: 900, currency: 'EGP', num_items: 2 })
  })

  it('sends a visitor with an empty cart back to the cart', async () => {
    renderWithI18n(<GuestCheckout governorates={governorates} />)
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/cart?notice=empty'))
  })

  it('sends a cart with an item that cannot be bought back to the cart', async () => {
    addToGuestCart(TEE, 5)
    addToGuestCart({ variantId: 5, slug: 'retired-product', quantity: 1 }, 5)
    renderWithI18n(<GuestCheckout governorates={governorates} />)
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/cart?notice=unavailable'))
  })

  it('explains when the cart cannot be loaded, with a way back to it', async () => {
    server.use(http.get(`${API}/api/products/:slug`, () => HttpResponse.json({}, { status: 500 })))
    addToGuestCart(TEE, 5)
    renderWithI18n(<GuestCheckout governorates={governorates} />)
    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't load your cart.")
    expect(screen.getByRole('link', { name: 'Back to cart' })).toHaveAttribute('href', '/cart')
  })

  it('places the guest order, empties the browser cart and opens the order page', async () => {
    addToGuestCart(TEE, 5)
    renderWithI18n(<GuestCheckout governorates={governorates} />)
    await screen.findByText('Graphic Oversized Tee')
    await fillForm()
    await userEvent.click(placeOrder())

    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/order/guest-token-2001?placed=1'))
    expect(router.replace).toHaveBeenCalledTimes(1)
    const [order] = guestOrders()
    expect(order).toMatchObject({
      shippingName: 'Guest Buyer',
      shippingPhone: '01001234567',
      governorateId: 3,
      addressLine: '5 Corniche Road',
      notes: null,
      total: 965,
      items: [{ productVariantId: GRAPHIC_TEE_BLACK_S, quantity: 2 }],
    })
    expect(readGuestCart()).toEqual([])
    expect(screen.getByRole('status')).toHaveTextContent('Taking you to your order…')
  })

  it('fixes the cart to what is available and lists what changed (409 cartChanged)', async () => {
    addToGuestCart(TEE, 5)
    addToGuestCart(TSHIRT, 1)
    server.use(
      http.post(`${API}/api/orders/guest`, () =>
        apiError(409, 'cartChanged', 'Changed.', undefined, {
          items: [
            { itemId: null, variantId: GRAPHIC_TEE_BLACK_S, status: 'quantityReduced', maxQuantity: 1 },
            { itemId: null, variantId: TSHIRT_BLACK_M, status: 'outOfStock', maxQuantity: 0 },
          ],
        }),
      ),
    )
    renderWithI18n(<GuestCheckout governorates={governorates} />)
    await screen.findByText('Classic Cotton T-Shirt')
    await fillForm()
    await userEvent.click(placeOrder())

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Graphic Oversized Tee (Black / S) — only 1 available')
    expect(alert).toHaveTextContent('Classic Cotton T-Shirt (Black / M) — out of stock')
    expect(alert).toHaveTextContent("We've updated your cart to what's available.")
    expect(readGuestCart()).toEqual([{ ...TEE, quantity: 1 }])
    // The order shown follows the fixed cart; what was typed stays.
    await vi.waitFor(() => expect(screen.queryByText('Classic Cotton T-Shirt')).not.toBeInTheDocument())
    expect(screen.getByLabelText('Address')).toHaveValue('5 Corniche Road')
    expect(router.replace).not.toHaveBeenCalled()
  })

  it('shows a spinner on the disabled place-order button while the order is sent', async () => {
    addToGuestCart(TEE, 5)
    let release: () => void = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    server.use(
      http.post(`${API}/api/orders/guest`, async () => {
        await held
        return apiError(400, 'validationFailed', 'Invalid.', { governorateId: ['Unknown governorate.'] })
      }),
    )
    renderWithI18n(<GuestCheckout governorates={governorates} />)
    await screen.findByText('Graphic Oversized Tee')
    await fillForm()
    await userEvent.click(placeOrder())
    const button = await screen.findByRole('button', { name: 'Placing your order…' })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('aria-busy', 'true')
    expect(button.querySelector('svg.animate-spin')).not.toBeNull()
    release()
    expect(await screen.findByText('Unknown governorate.')).toBeInTheDocument()
    expect(placeOrder()).not.toHaveAttribute('aria-busy')
  })

  it("puts the API's field errors on the form", async () => {
    addToGuestCart(TEE, 5)
    server.use(http.post(`${API}/api/orders/guest`, () => apiError(400, 'validationFailed', 'Invalid.', { governorateId: ['Unknown governorate.'] })))
    renderWithI18n(<GuestCheckout governorates={governorates} />)
    await screen.findByText('Graphic Oversized Tee')
    await fillForm()
    await userEvent.click(placeOrder())
    expect(await screen.findByText('Unknown governorate.')).toBeInTheDocument()
  })

  it('goes back to the cart when the API finds nothing to order', async () => {
    addToGuestCart(TEE, 5)
    server.use(http.post(`${API}/api/orders/guest`, () => apiError(400, 'cartEmpty', 'The cart is empty.')))
    renderWithI18n(<GuestCheckout governorates={governorates} />)
    await screen.findByText('Graphic Oversized Tee')
    await fillForm()
    await userEvent.click(placeOrder())
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/cart?notice=empty'))
  })

  it('checks the form in the browser first', async () => {
    addToGuestCart(TEE, 5)
    renderWithI18n(<GuestCheckout governorates={governorates} />)
    await screen.findByText('Graphic Oversized Tee')
    await userEvent.click(placeOrder())
    expect(await screen.findByText('Choose your governorate.')).toBeInTheDocument()
    expect(callCount('POST /api/orders/guest')).toBe(0)
  })

  it('works in Arabic, naming the governorates in Arabic', async () => {
    addToGuestCart(TEE, 5)
    renderWithI18n(<GuestCheckout governorates={governorates} />, 'ar')
    await screen.findByText('Graphic Oversized Tee')
    expect(screen.getByRole('option', { name: 'الإسكندرية' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'اختار محافظتك' })).toBeInTheDocument()
  })
})
