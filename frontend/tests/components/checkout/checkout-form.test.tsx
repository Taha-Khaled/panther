import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CheckoutForm } from '@/components/checkout/checkout-form'
import { placeOrderAction } from '@/lib/orders/actions'
import { governorates } from '../../fixtures/governorates'
import { renderWithI18n } from '../../helpers/i18n'

vi.mock('@/lib/orders/actions', () => ({ placeOrderAction: vi.fn() }))

const action = vi.mocked(placeOrderAction)
const field = (label: string) => screen.getByLabelText(label)
const placeOrder = () => screen.getByRole('button', { name: /Place order|Placing your order/ })

async function fillValid() {
  await userEvent.type(field('Phone'), '+201000000002')
  await userEvent.selectOptions(field('Governorate'), 'Giza')
  await userEvent.type(field('Address'), '12 Tahrir Street')
}

beforeEach(() => action.mockReset())

describe('CheckoutForm', () => {
  it('prefills only the full name and says payment is cash on delivery', () => {
    render(<CheckoutForm defaultName="Demo Customer" governorates={governorates} />)
    expect(field('Full name')).toHaveValue('Demo Customer')
    expect(field('Phone')).toHaveValue('')
    expect(field('Governorate')).toHaveValue('')
    expect(screen.getByText('Payment: cash on delivery. You pay when your order arrives.')).toBeInTheDocument()
  })

  it('lists every governorate by its English name, after a "choose" prompt', () => {
    render(<CheckoutForm defaultName="" governorates={governorates} />)
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Choose your governorate',
      'Cairo',
      'Giza',
      'Alexandria',
      'Aswan',
    ])
    expect(screen.getByRole('option', { name: 'Choose your governorate' })).toBeDisabled()
  })

  it('names the governorates in Arabic for an Arabic visitor', () => {
    renderWithI18n(<CheckoutForm defaultName="" governorates={governorates} />, 'ar')
    expect(screen.getByRole('option', { name: 'الجيزة' })).toHaveValue('2')
    expect(screen.getByLabelText('المحافظة')).toBeInTheDocument()
  })

  it('reports the chosen governorate for the order summary', async () => {
    const onGovernorateChange = vi.fn()
    render(<CheckoutForm defaultName="" governorates={governorates} onGovernorateChange={onGovernorateChange} />)
    await userEvent.selectOptions(field('Governorate'), 'Aswan')
    expect(onGovernorateChange).toHaveBeenLastCalledWith(4)
  })

  it('checks each field in the browser before sending anything (US3-6)', async () => {
    render(<CheckoutForm defaultName="" governorates={governorates} />)
    await userEvent.type(field('Phone'), '0100abc')
    await userEvent.click(placeOrder())
    expect(await screen.findByText('Full name is required.')).toBeInTheDocument()
    expect(screen.getByText('Phone must contain digits 0-9 only, with an optional leading +.')).toBeInTheDocument()
    expect(screen.getByText('Choose your governorate.')).toBeInTheDocument()
    expect(screen.getByText('Address is required.')).toBeInTheDocument()
    expect(field('Governorate')).toHaveAttribute('aria-invalid', 'true')
    expect(field('Governorate')).toHaveAccessibleDescription('Choose your governorate.')
    expect(action).not.toHaveBeenCalled()
  })

  it('sends the details with the governorate id to the place-order action', async () => {
    action.mockResolvedValue(undefined as never)
    render(<CheckoutForm defaultName="Demo Customer" governorates={governorates} />)
    await fillValid()
    await userEvent.type(field('Notes (optional)'), 'Ring twice')
    await userEvent.click(placeOrder())
    expect(action).toHaveBeenCalledWith({
      shippingName: 'Demo Customer',
      shippingPhone: '+201000000002',
      governorateId: 2,
      addressLine: '12 Tahrir Street',
      notes: 'Ring twice',
    })
  })

  it('sends to the given submit function instead, e.g. the guest checkout', async () => {
    const submit = vi.fn().mockResolvedValue(undefined)
    render(<CheckoutForm defaultName="Guest" governorates={governorates} submit={submit} />)
    await fillValid()
    await userEvent.click(placeOrder())
    expect(submit).toHaveBeenCalledWith(expect.objectContaining({ shippingName: 'Guest', governorateId: 2 }))
    expect(action).not.toHaveBeenCalled()
  })

  it('sends one order for a double click, and shows a spinner on the disabled button while it runs (US3-7)', async () => {
    let finish: (value: never) => void = () => {}
    action.mockReturnValue(new Promise((resolve) => (finish = resolve)))
    render(<CheckoutForm defaultName="Demo Customer" governorates={governorates} />)
    await fillValid()
    await userEvent.dblClick(placeOrder())
    const button = await screen.findByRole('button', { name: 'Placing your order…' })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('aria-busy', 'true')
    expect(button.querySelector('svg.animate-spin')).not.toBeNull()
    expect(action).toHaveBeenCalledOnce()
    finish(undefined as never)
    await vi.waitFor(() => expect(placeOrder()).toBeEnabled())
  })

  it('cannot be sent while busy', () => {
    render(<CheckoutForm defaultName="Demo Customer" governorates={governorates} busy />)
    expect(placeOrder()).toBeDisabled()
  })

  it('lists the changed items and keeps what was typed (AC 7)', async () => {
    action.mockResolvedValue({
      ok: false,
      changedItems: [{ name: 'Linen Summer Shirt', colorName: 'Beige', sizeName: 'M', status: 'outOfStock', maxQuantity: 0 }],
    })
    render(<CheckoutForm defaultName="Demo Customer" governorates={governorates} />)
    await fillValid()
    await userEvent.click(placeOrder())
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Linen Summer Shirt (Beige / M) — out of stock')
    expect(alert).not.toHaveTextContent("We've updated your cart")
    expect(field('Governorate')).toHaveValue('2')
  })

  it('says when the cart was already fixed for them (guest checkout)', async () => {
    action.mockResolvedValue({
      ok: false,
      adjusted: true,
      changedItems: [{ name: 'Classic Cotton T-Shirt', colorName: 'Black', sizeName: 'M', status: 'quantityReduced', maxQuantity: 1 }],
    })
    render(<CheckoutForm defaultName="Demo Customer" governorates={governorates} />)
    await fillValid()
    await userEvent.click(placeOrder())
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('only 1 available')
    expect(alert).toHaveTextContent("We've updated your cart to what's available. Check your order and place it again.")
  })

  it('asks to try again after a conflict, keeping what was typed (US3-8)', async () => {
    action.mockResolvedValue({ ok: false, formError: 'Please try again.' })
    render(<CheckoutForm defaultName="Demo Customer" governorates={governorates} />)
    await fillValid()
    await userEvent.click(placeOrder())
    expect(await screen.findByRole('alert')).toHaveTextContent('Please try again.')
    expect(field('Address')).toHaveValue('12 Tahrir Street')
  })

  it("puts the server's field errors on their fields", async () => {
    action.mockResolvedValue({ ok: false, fieldErrors: { governorateId: 'Unknown governorate.' } })
    render(<CheckoutForm defaultName="Demo Customer" governorates={governorates} />)
    await fillValid()
    await userEvent.click(placeOrder())
    expect(await screen.findByText('Unknown governorate.')).toBeInTheDocument()
    expect(field('Governorate')).toHaveAccessibleDescription('Unknown governorate.')
  })

  it('clears the previous result when the order is sent again', async () => {
    action.mockResolvedValueOnce({ ok: false, formError: 'Please try again.' }).mockResolvedValueOnce(undefined as never)
    render(<CheckoutForm defaultName="Demo Customer" governorates={governorates} />)
    await fillValid()
    await userEvent.click(placeOrder())
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    await userEvent.click(placeOrder())
    await vi.waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
    expect(action).toHaveBeenCalledTimes(2)
  })
})
