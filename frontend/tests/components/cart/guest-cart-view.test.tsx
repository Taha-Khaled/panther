import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GuestCartView } from '@/components/cart/guest-cart-view'
import { addToGuestCart, clearGuestCart, readGuestCart } from '@/lib/cart/guest-cart-store'
import { GRAPHIC_TEE_BLACK_S, TSHIRT_BLACK_M } from '../../fixtures/cart'
import { createCookieJar } from '../../helpers/cookie-jar'
import { server } from '../../msw/server'

vi.mock('next/headers', () => ({ cookies: async () => createCookieJar() }))

const OVERSIZED_TEE = { variantId: GRAPHIC_TEE_BLACK_S, slug: 'graphic-oversized-tee', quantity: 2 }
const TEE = { variantId: TSHIRT_BLACK_M, slug: 'classic-cotton-t-shirt', quantity: 1 }

const summary = () => screen.getByRole('region', { name: 'Order summary' })

beforeEach(() => {
  localStorage.clear()
  clearGuestCart()
})

describe('GuestCartView', () => {
  it('shows an empty cart with a way back to the products (FR-017)', () => {
    render(<GuestCartView />)
    expect(screen.getByText("There's nothing in your cart yet.")).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Keep shopping' })).toHaveAttribute('href', '/products')
  })

  it('shows the resolved line, a subtotal of 900 and the shipping note (AC 1)', async () => {
    addToGuestCart(OVERSIZED_TEE, 5)
    render(<GuestCartView />)
    expect(await screen.findByRole('link', { name: 'Graphic Oversized Tee' })).toBeInTheDocument()
    expect(screen.getByText('Black / S')).toBeInTheDocument()
    expect(within(summary()).getByText('Subtotal').nextSibling).toHaveTextContent(/EGP.900\.00/)
    expect(within(summary()).getByText('Shipping is calculated at checkout.')).toBeInTheDocument()
  })

  it('offers checkout without logging in (guest checkout)', async () => {
    addToGuestCart(OVERSIZED_TEE, 5)
    render(<GuestCartView />)
    expect(await screen.findByRole('link', { name: 'Checkout' })).toHaveAttribute('href', '/checkout')
    expect(screen.queryByText(/Log in/)).not.toBeInTheDocument()
  })

  it('disables checkout while a line needs attention', async () => {
    addToGuestCart(OVERSIZED_TEE, 5)
    addToGuestCart({ variantId: 5, slug: 'retired-product', quantity: 1 }, 5)
    render(<GuestCartView />)
    expect(await screen.findByRole('button', { name: 'Checkout' })).toBeDisabled()
    expect(screen.queryByRole('link', { name: 'Checkout' })).not.toBeInTheDocument()
    expect(screen.getByText('Update or remove the items marked above to check out.')).toBeInTheDocument()
  })

  it('saves a quantity change in the browser and shows the new total', async () => {
    addToGuestCart(OVERSIZED_TEE, 5)
    render(<GuestCartView />)
    await userEvent.click(await screen.findByRole('button', { name: 'Increase quantity of Graphic Oversized Tee' }))
    expect(readGuestCart()).toEqual([{ ...OVERSIZED_TEE, quantity: 3 }])
    expect(await within(summary()).findByText(/EGP.1,350\.00/)).toBeInTheDocument()
  })

  it('removes a line', async () => {
    addToGuestCart(OVERSIZED_TEE, 5)
    addToGuestCart(TEE, 1)
    render(<GuestCartView />)
    await userEvent.click(await screen.findByRole('button', { name: 'Remove Classic Cotton T-Shirt' }))
    expect(readGuestCart()).toEqual([OVERSIZED_TEE])
    expect(await screen.findByRole('link', { name: 'Graphic Oversized Tee' })).toBeInTheDocument()
  })

  it('clears the cart after the visitor confirms (FR-014)', async () => {
    addToGuestCart(OVERSIZED_TEE, 5)
    render(<GuestCartView />)
    await userEvent.click(await screen.findByRole('button', { name: 'Clear cart' }))
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Clear cart' }))
    expect(readGuestCart()).toEqual([])
    expect(screen.getByText("There's nothing in your cart yet.")).toBeInTheDocument()
  })

  it('shows a line for a product that is no longer sold, which can be removed', async () => {
    addToGuestCart({ variantId: 5, slug: 'retired-product', quantity: 1 }, 5)
    render(<GuestCartView />)
    expect(await screen.findByText('Unavailable item')).toBeInTheDocument()
    expect(screen.getByText('This item is no longer available.')).toBeInTheDocument()
    expect(within(summary()).getByText('Subtotal').nextSibling).toHaveTextContent(/EGP.0\.00/)
  })

  it('shows an error with a way to clear the cart when it cannot be resolved', async () => {
    server.use(http.get('http://api.test/api/products/:slug', () => HttpResponse.json({}, { status: 500 })))
    addToGuestCart(OVERSIZED_TEE, 5)
    render(<GuestCartView />)
    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't load your cart.")
    await userEvent.click(screen.getByRole('button', { name: 'Clear cart' }))
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Clear cart' }))
    expect(readGuestCart()).toEqual([])
  })
})
