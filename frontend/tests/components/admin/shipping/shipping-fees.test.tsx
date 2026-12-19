import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ShippingFees } from '@/components/admin/shipping/shipping-fees'
import { updateShippingFeeAction } from '@/lib/admin/shipping/actions'
import { governorates } from '../../../fixtures/governorates'
import { renderWithI18n } from '../../../helpers/i18n'

vi.mock('@/lib/admin/shipping/actions', () => ({ updateShippingFeeAction: vi.fn() }))

const action = vi.mocked(updateShippingFeeAction)
const feeOf = (name: string) => screen.getByRole('spinbutton', { name: `Shipping fee for ${name}` })
const saveFor = (name: string) => screen.getByRole('button', { name: `Save the shipping fee for ${name}` })

beforeEach(() => action.mockReset())

describe('ShippingFees', () => {
  it('lists every governorate with its current fee and a Save per row', () => {
    render(<ShippingFees governorates={governorates} />)
    const table = screen.getByRole('table', { name: 'Shipping fees' })
    expect(within(table).getAllByRole('row')).toHaveLength(governorates.length + 1)
    expect(feeOf('Cairo')).toHaveValue(50)
    expect(feeOf('Aswan')).toHaveValue(120.5)
    expect(saveFor('Giza')).toBeEnabled()
  })

  it('says when there are no governorates', () => {
    render(<ShippingFees governorates={[]} />)
    expect(screen.getByText('There are no governorates yet.')).toBeInTheDocument()
  })

  it("saves one row's fee and confirms it", async () => {
    action.mockResolvedValue({ ok: true, governorate: { ...governorates[1], shippingFee: 70 } })
    render(<ShippingFees governorates={governorates} />)
    await userEvent.clear(feeOf('Giza'))
    await userEvent.type(feeOf('Giza'), '70')
    await userEvent.click(saveFor('Giza'))
    expect(action).toHaveBeenCalledWith({ id: 2, shippingFee: 70 })
    expect(await screen.findByRole('status')).toHaveTextContent(/Shipping fee for Giza saved: EGP.70\.00\./)
    expect(feeOf('Giza')).toHaveAccessibleDescription(/Shipping fee for Giza saved/)
  })

  it('shows a spinner on the disabled button while saving, and sends one request for a double click', async () => {
    let finish: (value: Awaited<ReturnType<typeof updateShippingFeeAction>>) => void = () => {}
    action.mockReturnValue(new Promise((resolve) => (finish = resolve)))
    render(<ShippingFees governorates={governorates} />)
    await userEvent.dblClick(saveFor('Cairo'))
    const button = saveFor('Cairo')
    expect(button).toBeDisabled()
    expect(button).toHaveTextContent('Saving…')
    expect(button).toHaveAttribute('aria-busy', 'true')
    expect(button.querySelector('svg.animate-spin')).not.toBeNull()
    expect(saveFor('Giza')).toBeEnabled()
    expect(saveFor('Giza')).not.toHaveAttribute('aria-busy')
    expect(action).toHaveBeenCalledOnce()
    finish({ ok: true, governorate: governorates[0] })
    await vi.waitFor(() => expect(saveFor('Cairo')).toBeEnabled())
  })

  it('checks the fee in the browser before sending it', async () => {
    render(<ShippingFees governorates={governorates} />)
    await userEvent.clear(feeOf('Cairo'))
    await userEvent.click(saveFor('Cairo'))
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a fee.')
    expect(feeOf('Cairo')).toHaveAttribute('aria-invalid', 'true')
    await userEvent.type(feeOf('Cairo'), '12.345')
    await userEvent.click(saveFor('Cairo'))
    expect(screen.getByRole('alert')).toHaveTextContent('The fee must be a number from 0 to 100,000 with at most 2 decimal places.')
    expect(action).not.toHaveBeenCalled()
  })

  it("shows the action's error on the row", async () => {
    action.mockResolvedValue({ ok: false, message: 'This governorate no longer exists.' })
    render(<ShippingFees governorates={governorates} />)
    await userEvent.click(saveFor('Alexandria'))
    expect(await screen.findByRole('alert')).toHaveTextContent('This governorate no longer exists.')
  })

  it('is in Arabic for an Arabic admin, with Arabic governorate names', async () => {
    action.mockResolvedValue({ ok: true, governorate: governorates[0] })
    renderWithI18n(<ShippingFees governorates={governorates} />, 'ar')
    expect(screen.getByRole('table', { name: 'مصاريف الشحن' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'احفظ مصاريف شحن القاهرة' }))
    expect(await screen.findByRole('status')).toHaveTextContent('اتحفظت مصاريف شحن القاهرة')
  })
})
