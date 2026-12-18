// Light/dark theme: the visitor's choice is kept in a cookie so the server renders `class="dark"`
// on <html> without a flash; with no choice yet, the OS preference applies.

export type Theme = 'light' | 'dark'

export const THEME_COOKIE = 'theme'
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365

/** The stored choice, or null when there is none (or it is not one we know). */
export function parseTheme(value: string | undefined | null): Theme | null {
  return value === 'light' || value === 'dark' ? value : null
}

/** The `document.cookie` string that stores the choice for a year. */
export function themeCookie(theme: Theme): string {
  return `${THEME_COOKIE}=${theme}; Max-Age=${ONE_YEAR_SECONDS}; Path=/; SameSite=Lax`
}

/** Runs before paint when there is no cookie: follows the OS preference. */
export const SYSTEM_THEME_SCRIPT =
  "try{if(matchMedia('(prefers-color-scheme: dark)').matches)document.documentElement.classList.add('dark')}catch(e){}"
