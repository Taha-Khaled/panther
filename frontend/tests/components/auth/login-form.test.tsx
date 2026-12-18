import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { LoginForm } from '@/components/auth/login-form'
import { loginAction } from '@/lib/auth/actions'
import { addToGuestCart, clearGuestCart } from '@/lib/cart/guest-cart-store'

vi.mock('@/lib/auth/actions', () => ({ loginAction: vi.fn() }))

const action = vi.mocked(loginAction)

beforeEach(() => {
  action.mockReset()
  localStorage.clear()
  clearGuestCart()
})

async function fillAndSubmit(phone: string, password: string) {
  if (phone) await userEvent.type(screen.getByLabelText('Phone'), phone)
  if (password) await userEvent.type(screen.getByLabelText('Password'), password)
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
}

describe('LoginForm', () => {
  it('checks the fields in the browser before calling the server', async () => {
    render(<LoginForm />)
    await fillAndSubmit('', '')
    expect(await screen.findByText('Phone is required.')).toBeInTheDocument()
    expect(screen.getByText('Password is required.')).toBeInTheDocument()
    expect(screen.getByLabelText('Phone')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Phone')).toHaveAccessibleDescription('Phone is required.')
    expect(action).not.toHaveBeenCalled()
  })

  it('sends the credentials and the returnUrl to the login action', async () => {
    action.mockResolvedValue(undefined as never)
    render(<LoginForm returnUrl="/account" />)
    await fillAndSubmit('01000000002', 'secret123')
    expect(action).toHaveBeenCalledWith({
      phone: '01000000002',
      password: 'secret123',
      returnUrl: '/account',
      guestCart: [],
    })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('sends the guest cart along so it can be merged (006 FR-019)', async () => {
    addToGuestCart({ variantId: 902, slug: 'basic-ribbed-top', quantity: 2 }, 5)
    action.mockResolvedValue(undefined as never)
    render(<LoginForm returnUrl="/checkout" />)
    await fillAndSubmit('01000000002', 'secret123')
    expect(action).toHaveBeenCalledWith(
      expect.objectContaining({ returnUrl: '/checkout', guestCart: [{ variantId: 902, slug: 'basic-ribbed-top', quantity: 2 }] }),
    )
  })

  it('shows the generic login error from the server (AC8)', async () => {
    action.mockResolvedValue({ ok: false, formError: 'Phone number or password is incorrect.' })
    render(<LoginForm />)
    await fillAndSubmit('01000000002', 'wrong')
    expect(await screen.findByRole('alert')).toHaveTextContent('Phone number or password is incorrect.')
  })

  it('shows server field errors on their fields', async () => {
    action.mockResolvedValue({ ok: false, fieldErrors: { password: 'Password is too long.' } })
    render(<LoginForm />)
    await fillAndSubmit('01000000002', 'secret123')
    expect(await screen.findByText('Password is too long.')).toBeInTheDocument()
    expect(screen.getByLabelText('Password')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Phone')).not.toHaveAttribute('aria-invalid')
  })

  it('clears an earlier form error on the next try', async () => {
    action.mockResolvedValueOnce({ ok: false, formError: 'Phone number or password is incorrect.' })
    action.mockResolvedValueOnce({ ok: false, fieldErrors: {} })
    render(<LoginForm />)
    await fillAndSubmit('01000000002', 'wrong')
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
    await vi.waitFor(() => expect(action).toHaveBeenCalledTimes(2))
    await vi.waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
  })

  it('asks for a phone number with a phone keyboard and autofill', () => {
    render(<LoginForm />)
    const phone = screen.getByLabelText('Phone')
    expect(phone).toHaveAttribute('type', 'tel')
    expect(phone).toHaveAttribute('autocomplete', 'tel')
    expect(phone).toHaveAttribute('inputmode', 'tel')
    expect(screen.queryByLabelText('Email')).not.toBeInTheDocument()
  })

  it('rejects a phone that is not digits before calling the server', async () => {
    render(<LoginForm />)
    await fillAndSubmit('customer@store.local', 'secret123')
    expect(await screen.findByText('Phone must contain digits 0-9 only, with an optional leading +.')).toBeInTheDocument()
    expect(action).not.toHaveBeenCalled()
  })

  it('trims the phone before sending it', async () => {
    action.mockResolvedValue(undefined as never)
    render(<LoginForm />)
    await fillAndSubmit(' +201000000002 ', 'secret123')
    expect(action).toHaveBeenCalledWith(expect.objectContaining({ phone: '+201000000002', password: 'secret123' }))
  })

  it('disables the button while logging in', async () => {
    let finish: (value: undefined) => void = () => undefined
    action.mockReturnValue(new Promise((resolve) => (finish = resolve as never)) as never)
    render(<LoginForm />)
    await fillAndSubmit('01000000002', 'secret123')
    expect(await screen.findByRole('button', { name: 'Logging in…' })).toBeDisabled()
    finish(undefined)
    expect(await screen.findByRole('button', { name: 'Log in' })).toBeEnabled()
  })
})
