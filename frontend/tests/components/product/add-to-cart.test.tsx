import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AddToCart } from '@/components/product/add-to-cart'
import { addToCartAction } from '@/lib/cart/actions'
import { addToGuestCart, clearGuestCart, readGuestCart } from '@/lib/cart/guest-cart-store'
import { renderWithI18n } from '../../helpers/i18n'

vi.mock('@/lib/cart/actions', () => ({ addToCartAction: vi.fn() }))
const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }))
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  useRouter: () => router,
}))

const SLUG = 'basic-ribbed-top'
const addButton = () => screen.getByRole('button', { name: 'Add to cart' })
const orderNowButton = () => screen.getByRole('button', { name: 'Order now' })
const PRODUCT = { id: 7, name: 'Basic Ribbed Top', price: 300 }

beforeEach(() => {
  localStorage.clear()
  clearGuestCart()
  router.push.mockReset()
  delete (window as { fbq?: unknown }).fbq
})

describe('Order now', () => {
  it('cannot be used until a variant is chosen', () => {
    render(<AddToCart mode="guest" slug={SLUG} variant={null} quantity={1} />)
    expect(orderNowButton()).toBeDisabled()
  })

  it('adds to the guest cart, sends the pixel AddToCart and goes to checkout', async () => {
    const fbq = vi.fn()
    Object.assign(window, { fbq })
    render(<AddToCart mode="guest" slug={SLUG} product={PRODUCT} variant={{ id: 902, maxQuantity: 5 }} quantity={2} />)
    await userEvent.click(orderNowButton())
    expect(readGuestCart()).toEqual([{ variantId: 902, slug: SLUG, quantity: 2 }])
    expect(fbq).toHaveBeenCalledWith('track', 'AddToCart', expect.objectContaining({ value: 600, currency: 'EGP' }))
    expect(router.push).toHaveBeenCalledWith('/checkout')
  })

  it('still goes to checkout when the item is already in the cart at its limit', async () => {
    addToGuestCart({ variantId: 102, slug: 'classic-cotton-t-shirt', quantity: 1 }, 1)
    render(<AddToCart mode="guest" slug="classic-cotton-t-shirt" variant={{ id: 102, maxQuantity: 1 }} quantity={1} />)
    await userEvent.click(orderNowButton())
    expect(readGuestCart()).toEqual([{ variantId: 102, slug: 'classic-cotton-t-shirt', quantity: 1 }])
    expect(router.push).toHaveBeenCalledWith('/checkout')
  })

  it('stays on the page with a message when the guest cart is full', async () => {
    for (let id = 1; id <= 30; id++) addToGuestCart({ variantId: id, slug: SLUG, quantity: 1 }, 5)
    render(<AddToCart mode="guest" slug={SLUG} variant={{ id: 902, maxQuantity: 5 }} quantity={1} />)
    await userEvent.click(orderNowButton())
    expect(router.push).not.toHaveBeenCalled()
    expect(screen.getByRole('status')).toHaveTextContent('Your cart is full (30 different items).')
  })

  it('adds to the server cart for a customer, with a spinner while it runs, then goes to checkout', async () => {
    let finish: (value: { ok: true }) => void = () => {}
    vi.mocked(addToCartAction).mockReset().mockReturnValue(new Promise((resolve) => (finish = resolve)))
    render(<AddToCart mode="customer" slug={SLUG} variant={{ id: 902, maxQuantity: 5 }} quantity={1} />)
    await userEvent.click(orderNowButton())
    expect(orderNowButton()).toBeDisabled()
    expect(addButton()).toBeDisabled()
    expect(orderNowButton()).toHaveAttribute('aria-busy', 'true')
    expect(orderNowButton().querySelector('svg.animate-spin')).not.toBeNull()
    expect(addButton().querySelector('svg.animate-spin')).toBeNull()
    finish({ ok: true })
    await vi.waitFor(() => expect(router.push).toHaveBeenCalledWith('/checkout'))
    expect(addToCartAction).toHaveBeenCalledWith({ variantId: 902, quantity: 1, returnPath: '/products/basic-ribbed-top' })
    expect(readGuestCart()).toEqual([])
  })

  it("shows the API's message and stays when a customer's add fails", async () => {
    vi.mocked(addToCartAction).mockReset().mockResolvedValue({ ok: false, message: 'Only 1 available in total.' })
    render(<AddToCart mode="customer" slug={SLUG} variant={{ id: 102, maxQuantity: 1 }} quantity={1} />)
    await userEvent.click(orderNowButton())
    expect(await screen.findByRole('status')).toHaveTextContent('Only 1 available in total.')
    expect(router.push).not.toHaveBeenCalled()
  })

  it('is labelled in Egyptian Arabic for an Arabic visitor', () => {
    renderWithI18n(<AddToCart mode="guest" slug={SLUG} variant={{ id: 902, maxQuantity: 5 }} quantity={1} />, 'ar')
    expect(screen.getByRole('button', { name: 'اطلب دلوقتي' })).toBeEnabled()
  })
})

describe('AddToCart for a visitor', () => {
  it('cannot be used until a color and an in-stock size are chosen (FR-004)', () => {
    render(<AddToCart mode="guest" slug={SLUG} variant={null} quantity={1} />)
    expect(addButton()).toBeDisabled()
    expect(screen.getByText('Choose a size to add this item to your cart.')).toBeInTheDocument()
  })

  it('adds the chosen quantity to the guest cart and confirms (AC 1)', async () => {
    render(<AddToCart mode="guest" slug={SLUG} variant={{ id: 902, maxQuantity: 5 }} quantity={2} />)
    await userEvent.click(addButton())
    expect(readGuestCart()).toEqual([{ variantId: 902, slug: SLUG, quantity: 2 }])
    expect(screen.getByRole('status')).toHaveTextContent('Added to your cart.')
  })

  it('explains the limit when Black/M (max 1) is added twice (AC 3)', async () => {
    render(<AddToCart mode="guest" slug="classic-cotton-t-shirt" variant={{ id: 102, maxQuantity: 1 }} quantity={1} />)
    await userEvent.click(addButton())
    await userEvent.click(addButton())
    expect(readGuestCart()).toEqual([{ variantId: 102, slug: 'classic-cotton-t-shirt', quantity: 1 }])
    expect(screen.getByRole('status')).toHaveTextContent('You already have the most you can buy of this item (1).')
  })

  it('adds up to the limit and says so', async () => {
    addToGuestCart({ variantId: 902, slug: SLUG, quantity: 4 }, 5)
    render(<AddToCart mode="guest" slug={SLUG} variant={{ id: 902, maxQuantity: 5 }} quantity={3} />)
    await userEvent.click(addButton())
    expect(readGuestCart()[0].quantity).toBe(5)
    expect(screen.getByRole('status')).toHaveTextContent('Added to your cart. You can have at most 5 of this item.')
  })

  it('refuses a 31st different item', async () => {
    for (let id = 1; id <= 30; id++) addToGuestCart({ variantId: id, slug: SLUG, quantity: 1 }, 5)
    render(<AddToCart mode="guest" slug={SLUG} variant={{ id: 902, maxQuantity: 5 }} quantity={1} />)
    await userEvent.click(addButton())
    expect(readGuestCart()).toHaveLength(30)
    expect(screen.getByRole('status')).toHaveTextContent('Your cart is full (30 different items).')
  })
})

describe('AddToCart for a customer', () => {
  beforeEach(() => {
    vi.mocked(addToCartAction).mockReset()
  })

  it('adds to the server cart with the product page as the return path, never the guest cart', async () => {
    vi.mocked(addToCartAction).mockResolvedValue({ ok: true })
    render(<AddToCart mode="customer" slug={SLUG} variant={{ id: 902, maxQuantity: 5 }} quantity={2} />)
    await userEvent.click(addButton())
    expect(addToCartAction).toHaveBeenCalledWith({ variantId: 902, quantity: 2, returnPath: '/products/basic-ribbed-top' })
    expect(await screen.findByText('Added to your cart.')).toBeInTheDocument()
    expect(readGuestCart()).toEqual([])
  })

  it("shows the API's friendly message next to the button (FR-006)", async () => {
    vi.mocked(addToCartAction).mockResolvedValue({ ok: false, message: 'Only 1 available in total.' })
    render(<AddToCart mode="customer" slug={SLUG} variant={{ id: 102, maxQuantity: 1 }} quantity={1} />)
    await userEvent.click(addButton())
    expect(await screen.findByRole('status')).toHaveTextContent('Only 1 available in total.')
  })

  it('disables the button while the item is being added', async () => {
    let finish: (value: { ok: true }) => void = () => {}
    vi.mocked(addToCartAction).mockReturnValue(new Promise((resolve) => (finish = resolve)))
    render(<AddToCart mode="customer" slug={SLUG} variant={{ id: 902, maxQuantity: 5 }} quantity={1} />)
    await userEvent.click(addButton())
    expect(addButton()).toBeDisabled()
    expect(addButton()).toHaveAttribute('aria-busy', 'true')
    expect(addButton().querySelector('svg.animate-spin')).not.toBeNull()
    expect(orderNowButton()).not.toHaveAttribute('aria-busy')
    finish({ ok: true })
    expect(await screen.findByText('Added to your cart.')).toBeInTheDocument()
    // The message and the end of the pending state may land in separate renders.
    await vi.waitFor(() => expect(addButton()).toBeEnabled())
  })
})

describe('AddToCart without a cart', () => {
  it('renders nothing (admins, FR-003)', () => {
    const { container } = render(<AddToCart mode="none" slug={SLUG} variant={{ id: 902, maxQuantity: 5 }} quantity={1} />)
    expect(container).toBeEmptyDOMElement()
  })
})
