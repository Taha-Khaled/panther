import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RegisterForm } from '@/components/auth/register-form'
import { registerAction } from '@/lib/auth/actions'
import { addToGuestCart, clearGuestCart } from '@/lib/cart/guest-cart-store'

vi.mock('@/lib/auth/actions', () => ({ registerAction: vi.fn() }))

const action = vi.mocked(registerAction)

beforeEach(() => {
  action.mockReset()
  localStorage.clear()
  clearGuestCart()
})

const details = { fullName: 'New Person', email: 'customer@store.local', phone: '+20100', password: 'abc12345' }

async function fill(values: Partial<typeof details> = details) {
  if (values.fullName) await userEvent.type(screen.getByLabelText('Full name'), values.fullName)
  if (values.phone) await userEvent.type(screen.getByLabelText('Phone'), values.phone)
  if (values.email) await userEvent.type(screen.getByLabelText('Email (optional)'), values.email)
  if (values.password) await userEvent.type(screen.getByLabelText('Password'), values.password)
}

const submit = () => userEvent.click(screen.getByRole('button', { name: 'Create account' }))

describe('RegisterForm', () => {
  it('shows each problem on its field before anything is sent', async () => {
    render(<RegisterForm />)
    await fill({ fullName: 'A', email: 'nope', phone: '20a', password: 'abcdefgh' })
    await submit()
    expect(await screen.findByText('Full name must be at least 2 characters.')).toBeInTheDocument()
    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument()
    expect(screen.getByText('Phone must contain digits 0-9 only, with an optional leading +.')).toBeInTheDocument()
    expect(screen.getByText('Password must contain at least one digit.')).toBeInTheDocument()
    expect(action).not.toHaveBeenCalled()
  })

  it('sends the details and the returnUrl to the register action', async () => {
    action.mockResolvedValue(undefined as never)
    render(<RegisterForm returnUrl="/account" />)
    await fill()
    await submit()
    expect(action).toHaveBeenCalledWith({ ...details, returnUrl: '/account', guestCart: [] })
  })

  it('sends a blank email as null (email is optional)', async () => {
    action.mockResolvedValue(undefined as never)
    render(<RegisterForm />)
    await fill({ ...details, email: '' })
    await submit()
    expect(action).toHaveBeenCalledWith({ ...details, email: null, returnUrl: undefined, guestCart: [] })
  })

  it('shows an existing phone number on the phone field', async () => {
    action.mockResolvedValue({ ok: false, fieldErrors: { phone: 'An account with this phone number already exists.' } })
    render(<RegisterForm />)
    await fill()
    await submit()
    expect(await screen.findByText('An account with this phone number already exists.')).toBeInTheDocument()
    expect(screen.getByLabelText('Phone')).toHaveAccessibleDescription('An account with this phone number already exists.')
    expect(screen.getByLabelText('Email (optional)')).not.toHaveAttribute('aria-invalid')
  })

  it('sends the guest cart along so it can be merged (006 FR-019)', async () => {
    addToGuestCart({ variantId: 902, slug: 'basic-ribbed-top', quantity: 2 }, 5)
    action.mockResolvedValue(undefined as never)
    render(<RegisterForm />)
    await fill()
    await submit()
    expect(action).toHaveBeenCalledWith(expect.objectContaining({ guestCart: [{ variantId: 902, slug: 'basic-ribbed-top', quantity: 2 }] }))
  })

  it('shows an existing email on the email field and keeps the other values (AC7)', async () => {
    action.mockResolvedValue({ ok: false, fieldErrors: { email: 'An account with this email already exists.' } })
    render(<RegisterForm />)
    await fill()
    await submit()
    expect(await screen.findByText('An account with this email already exists.')).toBeInTheDocument()
    expect(screen.getByLabelText('Email (optional)')).toHaveAccessibleDescription('An account with this email already exists.')
    expect(screen.getByLabelText('Full name')).toHaveValue('New Person')
    expect(screen.getByLabelText('Phone')).toHaveValue('+20100')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows a form-level message from the server', async () => {
    action.mockResolvedValue({ ok: false, formError: "We can't reach the store right now. Please try again in a moment." })
    render(<RegisterForm />)
    await fill()
    await submit()
    expect(await screen.findByRole('alert')).toHaveTextContent("We can't reach the store right now.")
  })

  it('uses the right input types for phone and password managers', () => {
    render(<RegisterForm />)
    expect(screen.getByLabelText('Phone')).toHaveAttribute('type', 'tel')
    expect(screen.getByLabelText('Phone')).toHaveAttribute('inputmode', 'tel')
    expect(screen.getByLabelText('Email (optional)')).toHaveAttribute('type', 'email')
    // Phone (the login identifier) comes before the optional email.
    expect(screen.getAllByRole('textbox').map((input) => input.id)).toEqual(['register-name', 'register-phone', 'register-email'])
    expect(screen.getByLabelText('Password')).toHaveAttribute('autocomplete', 'new-password')
  })
})
