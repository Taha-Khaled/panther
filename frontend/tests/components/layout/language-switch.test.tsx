import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { LanguageSwitch } from '@/components/layout/language-switch'
import { renderWithI18n } from '../../helpers/i18n'

const refresh = vi.fn()
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  useRouter: () => ({ refresh }),
}))

function clearLocaleCookie() {
  document.cookie = 'locale=; Max-Age=0; Path=/'
}

beforeEach(() => {
  refresh.mockReset()
  clearLocaleCookie()
})

describe('LanguageSwitch', () => {
  it('offers Arabic, in Arabic, on an English page', () => {
    renderWithI18n(<LanguageSwitch />)
    const button = screen.getByRole('button', { name: 'العربية' })
    expect(button).toHaveTextContent('العربية')
    expect(screen.getByText('العربية')).toHaveAttribute('lang', 'ar')
  })

  it('offers English, in English, on an Arabic page', () => {
    renderWithI18n(<LanguageSwitch />, 'ar')
    expect(screen.getByRole('button', { name: 'English' })).toBeInTheDocument()
    expect(screen.getByText('English')).toHaveAttribute('lang', 'en')
  })

  it('stores Arabic in the cookie and renders the page again', async () => {
    renderWithI18n(<LanguageSwitch />)
    await userEvent.click(screen.getByRole('button', { name: 'العربية' }))
    expect(document.cookie).toContain('locale=ar')
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('stores English when switching back', async () => {
    renderWithI18n(<LanguageSwitch />, 'ar')
    await userEvent.click(screen.getByRole('button', { name: 'English' }))
    expect(document.cookie).toContain('locale=en')
    expect(refresh).toHaveBeenCalledTimes(1)
  })
})
