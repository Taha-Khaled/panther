import { describe, expect, it } from 'vitest'
import { parseTheme, SYSTEM_THEME_SCRIPT, THEME_COOKIE, themeCookie } from '@/lib/theme'

describe('theme', () => {
  it.each([
    ['dark', 'dark'],
    ['light', 'light'],
    [undefined, null],
    [null, null],
    ['', null],
    ['Dark', null],
    ['system', null],
  ])('reads the stored choice %o as %o', (value, theme) => {
    expect(parseTheme(value)).toBe(theme)
  })

  it('stores the choice in the `theme` cookie for a year, on the whole site', () => {
    expect(THEME_COOKIE).toBe('theme')
    expect(themeCookie('dark')).toBe('theme=dark; Max-Age=31536000; Path=/; SameSite=Lax')
    expect(themeCookie('light')).toBe('theme=light; Max-Age=31536000; Path=/; SameSite=Lax')
  })

  it('follows the OS preference before paint when there is no choice', () => {
    document.documentElement.classList.remove('dark')
    const matchMedia = (query: string) => ({ matches: query === '(prefers-color-scheme: dark)' })
    new Function('matchMedia', SYSTEM_THEME_SCRIPT)(matchMedia)
    expect(document.documentElement).toHaveClass('dark')
    document.documentElement.classList.remove('dark')
    new Function('matchMedia', SYSTEM_THEME_SCRIPT)(() => ({ matches: false }))
    expect(document.documentElement).not.toHaveClass('dark')
    // Never breaks the page, even without matchMedia.
    expect(() => new Function('matchMedia', SYSTEM_THEME_SCRIPT)(undefined)).not.toThrow()
  })
})
