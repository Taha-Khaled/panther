import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { SubmitButton } from '@/components/forms/submit-button'

describe('SubmitButton', () => {
  it('spins and waits while its form action runs, then is ready again', async () => {
    let finish: () => void = () => {}
    const action = () => new Promise<void>((resolve) => (finish = resolve))
    render(
      <form action={action}>
        <SubmitButton>Log out</SubmitButton>
      </form>,
    )
    const button = screen.getByRole('button', { name: 'Log out' })
    expect(button).toHaveAttribute('type', 'submit')
    expect(button).toBeEnabled()
    await userEvent.click(button)
    expect(await screen.findByRole('button', { name: 'Log out' })).toBeDisabled()
    expect(button).toHaveAttribute('aria-busy', 'true')
    expect(button.querySelector('svg.animate-spin')).not.toBeNull()
    finish()
    await expect.poll(() => button.hasAttribute('aria-busy')).toBe(false)
    expect(button).toBeEnabled()
  })

  it('also spins when told to', () => {
    render(<SubmitButton loading>Save</SubmitButton>)
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  })
})
