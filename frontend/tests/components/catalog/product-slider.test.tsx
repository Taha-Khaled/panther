import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ProductSlider } from '@/components/catalog/product-slider'

function renderSlider() {
  render(
    <ProductSlider title="New arrivals">
      {['One', 'Two', 'Three'].map((name) => (
        <li key={name}>{name}</li>
      ))}
    </ProductSlider>,
  )
  const region = screen.getByRole('region', { name: 'New arrivals' })
  const list = within(region).getByRole('list')
  const scrollBy = vi.fn()
  list.scrollBy = scrollBy
  return { region, list, scrollBy }
}

/** jsdom has no layout: give the row a size and a scroll position, then let it measure. */
function layout(list: HTMLElement, { scrollLeft, scrollWidth = 1500, clientWidth = 500 }: { scrollLeft: number; scrollWidth?: number; clientWidth?: number }) {
  Object.defineProperty(list, 'scrollWidth', { configurable: true, value: scrollWidth })
  Object.defineProperty(list, 'clientWidth', { configurable: true, value: clientWidth })
  Object.defineProperty(list, 'scrollLeft', { configurable: true, value: scrollLeft })
  fireEvent.scroll(list)
}

const previous = () => screen.getByRole('button', { name: 'Previous products' })
const next = () => screen.getByRole('button', { name: 'Next products' })

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('ProductSlider', () => {
  it('is a region named by its heading, with the products in a list', () => {
    const { region, list } = renderSlider()
    expect(within(region).getByRole('heading', { level: 2, name: 'New arrivals' })).toBeInTheDocument()
    expect(within(list).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['One', 'Two', 'Three'])
    expect(list).toHaveClass('snap-x', 'overflow-x-auto')
  })

  it('disables both buttons when everything fits', () => {
    renderSlider()
    expect(previous()).toBeDisabled()
    expect(next()).toBeDisabled()
  })

  it('disables previous at the start and next at the end', () => {
    const { list } = renderSlider()
    layout(list, { scrollLeft: 0 })
    expect(previous()).toBeDisabled()
    expect(next()).toBeEnabled()
    layout(list, { scrollLeft: 500 })
    expect(previous()).toBeEnabled()
    expect(next()).toBeEnabled()
    layout(list, { scrollLeft: 1000 })
    expect(previous()).toBeEnabled()
    expect(next()).toBeDisabled()
  })

  it('measures again when the window is resized', () => {
    const { list } = renderSlider()
    Object.defineProperty(list, 'scrollWidth', { configurable: true, value: 1500 })
    Object.defineProperty(list, 'clientWidth', { configurable: true, value: 500 })
    fireEvent(window, new Event('resize'))
    expect(next()).toBeEnabled()
  })

  it('scrolls one view smoothly with the buttons', async () => {
    const { list, scrollBy } = renderSlider()
    layout(list, { scrollLeft: 500 })
    await userEvent.click(next())
    expect(scrollBy).toHaveBeenLastCalledWith({ left: 500, behavior: 'smooth' })
    await userEvent.click(previous())
    expect(scrollBy).toHaveBeenLastCalledWith({ left: -500, behavior: 'smooth' })
  })

  it('does not animate the scroll when the visitor prefers reduced motion', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(prefers-reduced-motion: reduce)' }))
    const { list, scrollBy } = renderSlider()
    layout(list, { scrollLeft: 0 })
    await userEvent.click(next())
    expect(scrollBy).toHaveBeenLastCalledWith({ left: 500, behavior: 'auto' })
  })

  it('scrolls toward the inline end in right-to-left pages, where scrollLeft is negative', async () => {
    const { list, scrollBy } = renderSlider()
    const computed = window.getComputedStyle
    vi.spyOn(window, 'getComputedStyle').mockImplementation((element) =>
      element === list ? ({ direction: 'rtl' } as CSSStyleDeclaration) : computed(element),
    )
    layout(list, { scrollLeft: -500 })
    expect(previous()).toBeEnabled()
    expect(next()).toBeEnabled()
    await userEvent.click(next())
    expect(scrollBy).toHaveBeenLastCalledWith({ left: -500, behavior: 'smooth' })
    await userEvent.click(previous())
    expect(scrollBy).toHaveBeenLastCalledWith({ left: 500, behavior: 'smooth' })
    layout(list, { scrollLeft: -1000 })
    expect(next()).toBeDisabled()
  })
})
