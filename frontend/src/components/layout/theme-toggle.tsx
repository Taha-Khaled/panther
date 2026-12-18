'use client'

import { Moon, Sun } from 'lucide-react'
import { useSyncExternalStore } from 'react'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n/client'
import { type Theme, themeCookie } from '@/lib/theme'

/** Follows the `dark` class on <html>, which the server, the head script or this button sets. */
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  return () => observer.disconnect()
}

const isDark = () => document.documentElement.classList.contains('dark')

/** Switches between light and dark and remembers the choice in a cookie. */
export function ThemeToggle({ theme = null }: Readonly<{ theme?: Theme | null }>) {
  // The server knows only the cookie; without one the OS preference is read in the browser.
  const dark = useSyncExternalStore(subscribe, isDark, () => theme === 'dark')
  const t = useT()

  const toggle = () => {
    const next: Theme = dark ? 'light' : 'dark'
    document.documentElement.classList.toggle('dark', next === 'dark')
    document.cookie = themeCookie(next)
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      onClick={toggle}
      aria-label={dark ? t.header.lightMode : t.header.darkMode}
    >
      {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
    </Button>
  )
}
