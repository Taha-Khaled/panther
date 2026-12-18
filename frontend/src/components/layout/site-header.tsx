import Image from 'next/image'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { STORE_LOGO, STORE_NAME } from '@/lib/site'
import type { Theme } from '@/lib/theme'
import { CartSlot, type CartSlotState } from './cart-slot'
import { LanguageSwitch } from './language-switch'
import { SearchBox } from './search-box'
import { ThemeToggle } from './theme-toggle'

interface SiteHeaderProps {
  /** Category navigation (US1). */
  categoryMenu?: ReactNode
  /** Login/register or the user's name with logout (US3). */
  accountMenu?: ReactNode
  /** Which cart the header shows (006); none when omitted. */
  cart?: CartSlotState
  /** The theme stored in the cookie, or null to follow the OS preference. */
  theme?: Theme | null
}

const NO_CART: CartSlotState = { mode: 'none' }

export function SiteHeader({ categoryMenu, accountMenu, cart = NO_CART, theme = null }: Readonly<SiteHeaderProps>) {
  return (
    <header className="relative border-b bg-background">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3">
        {categoryMenu}
        <Link href="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
          <Image src={STORE_LOGO.src} width={STORE_LOGO.width} height={STORE_LOGO.height} alt="" priority className="h-8 w-auto dark:invert" />
          {STORE_NAME}
        </Link>
        <div className="order-last w-full sm:order-none sm:max-w-md sm:flex-1">
          <SearchBox />
        </div>
        <div className="ms-auto flex items-center gap-2">
          <LanguageSwitch />
          <ThemeToggle theme={theme} />
          {accountMenu}
          <CartSlot cart={cart} />
        </div>
      </div>
    </header>
  )
}
