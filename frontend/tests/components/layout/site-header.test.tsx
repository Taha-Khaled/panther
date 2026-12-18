import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SiteHeader } from '@/components/layout/site-header'

// The language switch refreshes the page through the router.
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  useRouter: () => ({ refresh: vi.fn() }),
}))

describe('SiteHeader', () => {
  it('links the logo and store name to the home page', () => {
    render(<SiteHeader />)
    const home = screen.getByRole('link', { name: 'Panther' })
    expect(home).toHaveAttribute('href', '/')
    const logo = within(home).getByRole('presentation')
    expect(logo).toHaveAttribute('alt', '')
    expect(logo.getAttribute('src')).toContain('panther-logo.png')
  })

  it('has a search form that sends `search` to /products with GET', () => {
    render(<SiteHeader />)
    const form = screen.getByRole('search')
    expect(form).toHaveAttribute('action', '/products')
    expect(form).toHaveAttribute('method', 'get')
    const input = within(form).getByRole('searchbox', { name: 'Search products' })
    expect(input).toHaveAttribute('name', 'search')
    expect(input).toHaveAttribute('maxlength', '100')
    expect(within(form).getByRole('button', { name: 'Search' })).toHaveAttribute('type', 'submit')
  })

  it('shows no cart unless one is given (admins)', () => {
    render(<SiteHeader />)
    expect(screen.queryByRole('link', { name: /^Cart/ })).not.toBeInTheDocument()
  })

  it('shows the cart it is given', () => {
    render(<SiteHeader cart={{ mode: 'customer', count: 3 }} />)
    expect(screen.getByRole('link', { name: 'Cart, 3 items' })).toHaveAttribute('href', '/cart')
  })

  it('has a theme toggle next to the account menu, showing the stored theme', () => {
    const { rerender } = render(<SiteHeader accountMenu={<span>Demo Customer</span>} />)
    const toggle = screen.getByRole('button', { name: 'Switch to dark mode' })
    expect(toggle.nextElementSibling).toHaveTextContent('Demo Customer')
    document.documentElement.classList.add('dark')
    rerender(<SiteHeader theme="dark" />)
    expect(screen.getByRole('button', { name: 'Switch to light mode' })).toBeInTheDocument()
    document.documentElement.classList.remove('dark')
  })

  it('inverts the black logo in dark mode', () => {
    render(<SiteHeader />)
    expect(within(screen.getByRole('link', { name: 'Panther' })).getByRole('presentation')).toHaveClass('dark:invert')
  })

  it('renders the category and account menu slots', () => {
    render(<SiteHeader categoryMenu={<nav aria-label="Categories" />} accountMenu={<span>Demo Customer</span>} />)
    expect(screen.getByRole('navigation', { name: 'Categories' })).toBeInTheDocument()
    expect(screen.getByText('Demo Customer')).toBeInTheDocument()
  })
})
