import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Trash2 } from 'lucide-react'
import { describe, expect, it, vi } from 'vitest'
import { Button } from '@/components/ui/button'

const spinner = (button: HTMLElement) => button.querySelector('svg.animate-spin')

describe('Button loading', () => {
  it('is a plain button without a spinner by default', () => {
    render(<Button>Save</Button>)
    const button = screen.getByRole('button', { name: 'Save' })
    expect(button).toBeEnabled()
    expect(button).not.toHaveAttribute('aria-busy')
    expect(spinner(button)).toBeNull()
  })

  it('shows a hidden spinner before the text, is busy and cannot be clicked again', async () => {
    const onClick = vi.fn()
    render(
      <Button loading onClick={onClick}>
        Save
      </Button>,
    )
    const button = screen.getByRole('button', { name: 'Save' })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('aria-busy', 'true')
    expect(button).toHaveAttribute('data-loading', 'true')
    expect(spinner(button)).toHaveAttribute('aria-hidden', 'true')
    await userEvent.click(button)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('replaces the icon of an icon button with the spinner, keeping its accessible name', () => {
    render(
      <Button size="icon" aria-label="Delete Black" loading>
        <Trash2 aria-hidden="true" data-testid="trash" />
      </Button>,
    )
    const button = screen.getByRole('button', { name: 'Delete Black' })
    expect(spinner(button)).not.toBeNull()
    expect(screen.queryByTestId('trash')).not.toBeInTheDocument()
  })

  it('stays disabled when asked even without loading', () => {
    render(<Button disabled>Save</Button>)
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  })

  it('leaves a slotted link alone (no spinner, no disabled attribute)', () => {
    render(
      <Button asChild loading>
        <a href="/admin">Dashboard</a>
      </Button>,
    )
    const link = screen.getByRole('link', { name: 'Dashboard' })
    expect(link).not.toHaveAttribute('disabled')
    expect(link).not.toHaveAttribute('aria-busy')
    expect(spinner(link)).toBeNull()
  })
})
