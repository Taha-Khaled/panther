import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GIVE_UP_MS, NavigationProgress, navigationTarget } from '@/components/layout/navigation-progress'
import { withLocale } from '../../helpers/i18n'

let pathname = '/'
let search = ''
vi.mock('next/navigation', () => ({
  usePathname: () => pathname,
  useSearchParams: () => new URLSearchParams(search),
}))

function page(children?: React.ReactNode, locale: 'en' | 'ar' = 'en') {
  return withLocale(
    locale,
    <>
      <NavigationProgress />
      {children}
    </>,
  )
}

const bar = () => screen.queryByRole('progressbar')

function click(element: HTMLElement, init: MouseEventInit = {}) {
  // Links handled by the router prevent the default; the bar must still start.
  element.addEventListener('click', (event) => event.preventDefault(), { once: true })
  fireEvent.click(element, init)
}

beforeEach(() => {
  pathname = '/'
  search = ''
  window.history.replaceState(null, '', '/')
})

afterEach(() => {
  vi.useRealTimers()
})

describe('NavigationProgress', () => {
  it('shows a bar when a link to another page is clicked, until the address changes', () => {
    const { rerender } = render(page(<a href="/somewhere">Products</a>))
    expect(bar()).toBeNull()
    click(screen.getByRole('link', { name: 'Products' }))
    expect(bar()).toHaveAccessibleName('Loading the page')
    pathname = '/somewhere'
    rerender(page(<a href="/somewhere">Products</a>))
    expect(bar()).toBeNull()
  })

  it('also stops when only the query changes', () => {
    const { rerender } = render(page(<a href="/somewhere?page=2">Next</a>))
    click(screen.getByRole('link', { name: 'Next' }))
    expect(bar()).not.toBeNull()
    search = 'page=2'
    rerender(page(<a href="/somewhere?page=2">Next</a>))
    expect(bar()).toBeNull()
  })

  it('starts for a GET form that is sent, not for one stopped by its own checks', () => {
    render(
      page(
        <>
          <form aria-label="filters" method="get" action="/admin/orders" onSubmit={(event) => event.preventDefault()} />
          <form aria-label="range" method="get" action="/admin" />
        </>,
      ),
    )
    fireEvent.submit(screen.getByRole('form', { name: 'filters' }))
    expect(bar()).toBeNull()
    const range = screen.getByRole('form', { name: 'range' })
    // jsdom cannot navigate: stop it after the bar's listener ran.
    document.addEventListener('submit', (event) => event.preventDefault(), { once: true })
    fireEvent.submit(range)
    expect(bar()).not.toBeNull()
  })

  it('gives up after a while when the page never changes', () => {
    vi.useFakeTimers()
    render(page(<a href="/cart">Cart</a>))
    click(screen.getByRole('link', { name: 'Cart' }))
    expect(bar()).not.toBeNull()
    act(() => vi.advanceTimersByTime(GIVE_UP_MS))
    expect(bar()).toBeNull()
  })

  it('names the bar in Arabic for an Arabic visitor', () => {
    render(page(<a href="/cart">Cart</a>, 'ar'))
    click(screen.getByRole('link', { name: 'Cart' }))
    expect(bar()).toHaveAccessibleName('الصفحة بتحمل')
  })
})

describe('navigationTarget', () => {
  function target(html: string, init: MouseEventInit = { button: 0 }) {
    document.body.innerHTML = html
    const element = document.body.querySelector('[data-click]') as HTMLElement
    const event = new MouseEvent('click', { bubbles: true, ...init })
    Object.defineProperty(event, 'target', { value: element })
    return navigationTarget(event)
  }

  it('is the address of a link to another page of the store', () => {
    expect(target('<a href="/somewhere?sort=newest"><span data-click>Products</span></a>')).toBe('/somewhere?sort=newest')
  })

  it.each([
    ['the same page', '<a data-click href="/">Home</a>', undefined],
    ['the same page with a hash', '<a data-click href="/#top">Top</a>', undefined],
    ['another site', '<a data-click href="https://example.com/">Out</a>', undefined],
    ['a new tab', '<a data-click href="/cart" target="_blank">Cart</a>', undefined],
    ['a download', '<a data-click href="/file.pdf" download>File</a>', undefined],
    ['no link', '<button data-click>Button</button>', undefined],
    ['a ctrl-click', '<a data-click href="/cart">Cart</a>', { button: 0, ctrlKey: true }],
    ['a middle click', '<a data-click href="/cart">Cart</a>', { button: 1 }],
  ])('is null for %s', (_, html, init) => {
    expect(target(html, init)).toBeNull()
  })
})
