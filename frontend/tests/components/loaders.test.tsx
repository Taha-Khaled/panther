import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DeleteCategoryButton } from '@/components/admin/categories/delete-category-button'
import { ImageCard } from '@/components/admin/images/image-card'
import { StatusButtons } from '@/components/admin/orders/status-buttons'
import { StatusPanel } from '@/components/admin/products/status-panel'
import { AddVariantForm } from '@/components/admin/variants/add-variant-form'
import { StockEditor } from '@/components/admin/variants/stock-editor'
import { CartLine } from '@/components/cart/cart-line'
import { ClearCartButton } from '@/components/cart/clear-cart-button'
import { CancelOrderButton } from '@/components/orders/cancel-order-button'
import { deleteCategoryAction } from '@/lib/admin/categories/actions'
import { deleteImageAction, updateImageAction } from '@/lib/admin/images/actions'
import { changeOrderStatusAction } from '@/lib/admin/orders/actions'
import { setProductStatusAction } from '@/lib/admin/products/actions'
import { addVariantAction, updateStockAction } from '@/lib/admin/variants/actions'
import { cancelOrderAction } from '@/lib/orders/actions'
import { ALLOWED_NEXT, COLORS, SIZES } from '../fixtures/admin'
import { lineView } from '../fixtures/cart'

// Every button that runs an action shows a spinner and waits while it runs.

vi.mock('@/lib/admin/categories/actions', () => ({ deleteCategoryAction: vi.fn() }))
vi.mock('@/lib/admin/images/actions', () => ({ deleteImageAction: vi.fn(), updateImageAction: vi.fn() }))
vi.mock('@/lib/admin/orders/actions', () => ({ changeOrderStatusAction: vi.fn() }))
vi.mock('@/lib/admin/products/actions', () => ({ setProductStatusAction: vi.fn() }))
vi.mock('@/lib/admin/variants/actions', () => ({ addVariantAction: vi.fn(), updateStockAction: vi.fn() }))
vi.mock('@/lib/orders/actions', () => ({ cancelOrderAction: vi.fn() }))

const spinning = (button: HTMLElement) => button.getAttribute('aria-busy') === 'true' && button.querySelector('svg.animate-spin') !== null

/** A promise the test settles when it wants the action to finish. */
function held<T>() {
  let settle: (value: T) => void = () => {}
  const promise = new Promise<T>((resolve) => (settle = resolve))
  return { promise, settle }
}

beforeEach(() => vi.resetAllMocks())

describe('loaders on admin actions', () => {
  it('spins only the status button that was pressed', async () => {
    const run = held<{ ok: true }>()
    vi.mocked(changeOrderStatusAction).mockReturnValue(run.promise)
    render(<StatusButtons orderId={8} orderNumber="ORD-0008" allowedNextStatuses={ALLOWED_NEXT.Pending} />)
    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    expect(spinning(screen.getByRole('button', { name: 'Confirm' }))).toBe(true)
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()
    expect(spinning(screen.getByRole('button', { name: 'Cancel' }))).toBe(false)
    run.settle({ ok: true })
    await expect.poll(() => screen.getByRole('button', { name: 'Confirm' }).hasAttribute('aria-busy')).toBe(false)
  })

  it('spins the cancel button after the confirmation', async () => {
    const run = held<{ ok: true }>()
    vi.mocked(changeOrderStatusAction).mockReturnValue(run.promise)
    render(<StatusButtons orderId={8} orderNumber="ORD-0008" allowedNextStatuses={ALLOWED_NEXT.Pending} />)
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Cancel order' }))
    expect(spinning(screen.getByRole('button', { name: 'Cancel' }))).toBe(true)
    run.settle({ ok: true })
  })

  it('spins Activate while the product status is saved', async () => {
    const run = held<{ ok: true }>()
    vi.mocked(setProductStatusAction).mockReturnValue(run.promise)
    render(<StatusPanel productId={1} productName="Hoodie" isActive={false} />)
    await userEvent.click(screen.getByRole('button', { name: 'Activate' }))
    expect(spinning(screen.getByRole('button', { name: 'Activate' }))).toBe(true)
    run.settle({ ok: true })
  })

  it('spins the delete icon of a category while it is deleted', async () => {
    const run = held<{ ok: true }>()
    vi.mocked(deleteCategoryAction).mockReturnValue(run.promise)
    render(<DeleteCategoryButton categoryId={4} name="T-Shirts" onResult={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Delete T-Shirts' }))
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    expect(spinning(screen.getByRole('button', { name: 'Delete T-Shirts' }))).toBe(true)
    run.settle({ ok: true })
  })

  it('spins Add variant while the variant is added', async () => {
    const run = held<{ ok: true }>()
    vi.mocked(addVariantAction).mockReturnValue(run.promise)
    render(<AddVariantForm productId={1} colors={COLORS} sizes={SIZES} onResult={vi.fn()} />)
    await userEvent.selectOptions(screen.getByLabelText('Color'), COLORS[0].name)
    await userEvent.selectOptions(screen.getByLabelText('Size'), 'M')
    await userEvent.type(screen.getByLabelText('Starting stock'), '4')
    await userEvent.click(screen.getByRole('button', { name: 'Add variant' }))
    expect(spinning(screen.getByRole('button', { name: 'Add variant' }))).toBe(true)
    run.settle({ ok: true })
  })

  it('spins the stock Save, then "Apply anyway" after a conflict', async () => {
    const first = held<Awaited<ReturnType<typeof updateStockAction>>>()
    const second = held<Awaited<ReturnType<typeof updateStockAction>>>()
    vi.mocked(updateStockAction).mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
    render(<StockEditor productId={1} variantId={12} variantLabel="Black / M" stock={4} version="v1" onSaved={vi.fn()} />)
    const field = screen.getByRole('spinbutton', { name: 'Stock for Black / M' })
    await userEvent.clear(field)
    await userEvent.type(field, '9')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(spinning(screen.getByRole('button', { name: 'Save' }))).toBe(true)
    first.settle({ ok: false, message: 'Changed.', conflict: { currentStock: 2, version: 'v2' } })
    const apply = await screen.findByRole('button', { name: 'Apply 9 anyway' })
    await userEvent.click(apply)
    expect(spinning(apply)).toBe(true)
    expect(spinning(screen.getByRole('button', { name: 'Save' }))).toBe(false)
    second.settle({ ok: true })
  })

  it('spins the image button that was used', async () => {
    const run = held<{ ok: true }>()
    vi.mocked(updateImageAction).mockReturnValue(run.promise)
    vi.mocked(deleteImageAction).mockReturnValue(held<{ ok: true }>().promise)
    const image = { id: 21, src: 'http://api.test/images/a.jpg', alt: 'A', displayOrder: 2, isMain: false }
    render(
      <ul>
        <ImageCard productId={1} image={image} label="Black image 2" onResult={vi.fn()} />
      </ul>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Make Black image 2 main' }))
    expect(spinning(screen.getByRole('button', { name: 'Make Black image 2 main' }))).toBe(true)
    expect(spinning(screen.getByRole('button', { name: 'Save' }))).toBe(false)
    expect(screen.getByRole('button', { name: 'Delete Black image 2' })).toBeDisabled()
    run.settle({ ok: true })
  })
})

describe('loaders in the store', () => {
  it('spins the cart control that was used while the change is saved', async () => {
    const onQuantityChange = vi.fn()
    const onRemove = vi.fn()
    const { rerender } = render(
      <ul>
        <CartLine line={lineView()} onQuantityChange={onQuantityChange} onRemove={onRemove} />
      </ul>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Increase quantity of Basic Ribbed Top' }))
    expect(onQuantityChange).toHaveBeenCalledWith(3)
    rerender(
      <ul>
        <CartLine line={lineView()} onQuantityChange={onQuantityChange} onRemove={onRemove} pending />
      </ul>,
    )
    expect(spinning(screen.getByRole('button', { name: 'Increase quantity of Basic Ribbed Top' }))).toBe(true)
    expect(spinning(screen.getByRole('button', { name: 'Decrease quantity of Basic Ribbed Top' }))).toBe(false)
    expect(screen.getByRole('button', { name: 'Remove Basic Ribbed Top' })).toBeDisabled()
  })

  it('spins Remove when the line is being removed', async () => {
    const onRemove = vi.fn()
    const { rerender } = render(
      <ul>
        <CartLine line={lineView()} onQuantityChange={vi.fn()} onRemove={onRemove} />
      </ul>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Remove Basic Ribbed Top' }))
    expect(onRemove).toHaveBeenCalledOnce()
    rerender(
      <ul>
        <CartLine line={lineView()} onQuantityChange={vi.fn()} onRemove={onRemove} pending />
      </ul>,
    )
    expect(spinning(screen.getByRole('button', { name: 'Remove Basic Ribbed Top' }))).toBe(true)
  })

  it('spins Clear cart while the cart is cleared', () => {
    render(<ClearCartButton onConfirm={vi.fn()} loading />)
    expect(spinning(screen.getByRole('button', { name: 'Clear cart' }))).toBe(true)
  })

  it('spins Cancel order while the order is cancelled', async () => {
    const run = held<{ ok: true }>()
    vi.mocked(cancelOrderAction).mockReturnValue(run.promise)
    render(<CancelOrderButton orderId={9} orderNumber="ORD-0009" canCancel />)
    await userEvent.click(screen.getByRole('button', { name: 'Cancel order' }))
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Cancel order' }))
    expect(spinning(screen.getByRole('button', { name: 'Cancelling…' }))).toBe(true)
    run.settle({ ok: true })
  })
})
