import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { act } from 'react'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it } from 'vitest'
import { ThemeToggle } from '@/components/layout/theme-toggle'

const html = document.documentElement

afterEach(() => {
  html.classList.remove('dark')
  document.cookie = 'theme=; Max-Age=0; Path=/'
})

describe('ThemeToggle', () => {
  it('offers dark mode on a light page', () => {
    render(<ThemeToggle />)
    expect(screen.getByRole('button', { name: 'Switch to dark mode' })).toBeInTheDocument()
  })

  it('offers light mode when the page is already dark (cookie or OS preference)', () => {
    html.classList.add('dark')
    render(<ThemeToggle />)
    expect(screen.getByRole('button', { name: 'Switch to light mode' })).toBeInTheDocument()
  })

  it('switches the page to dark and back, remembering the choice in the cookie', async () => {
    render(<ThemeToggle />)
    await userEvent.click(screen.getByRole('button', { name: 'Switch to dark mode' }))
    expect(html).toHaveClass('dark')
    expect(document.cookie).toContain('theme=dark')
    const toLight = await screen.findByRole('button', { name: 'Switch to light mode' })
    await userEvent.click(toLight)
    expect(html).not.toHaveClass('dark')
    expect(document.cookie).toContain('theme=light')
    expect(await screen.findByRole('button', { name: 'Switch to dark mode' })).toBeInTheDocument()
  })

  it('follows the page when something else changes the theme', async () => {
    render(<ThemeToggle />)
    await act(async () => {
      html.classList.add('dark')
    })
    expect(await screen.findByRole('button', { name: 'Switch to light mode' })).toBeInTheDocument()
  })

  it('renders the stored theme on the server', () => {
    expect(renderToString(<ThemeToggle theme="dark" />)).toContain('aria-label="Switch to light mode"')
    expect(renderToString(<ThemeToggle theme="light" />)).toContain('aria-label="Switch to dark mode"')
    expect(renderToString(<ThemeToggle />)).toContain('aria-label="Switch to dark mode"')
  })
})
