'use client'

import { useSyncExternalStore } from 'react'
import { ErrorMessage } from '@/components/layout/error-message'
import { browserLocale } from '@/i18n/browser'
import { I18nProvider } from '@/i18n/client'
import { DEFAULT_LOCALE, dir } from '@/i18n/config'
import { ar } from '@/i18n/dictionaries/ar'
import { en } from '@/i18n/dictionaries/en'
import { STORE_NAME } from '@/lib/site'
import './globals.css'

const noSubscription = () => () => {}

/**
 * Replaces the root layout when the layout itself fails (contracts/routes.md). The layout knew the
 * language; here the browser's cookie or languages decide, so both dictionaries are included.
 */
export default function GlobalError({ retry }: Readonly<{ error: unknown; retry: () => void }>) {
  const locale = useSyncExternalStore(noSubscription, browserLocale, () => DEFAULT_LOCALE)
  const dictionary = locale === 'ar' ? ar : en

  return (
    <html lang={locale} dir={dir(locale)}>
      <body>
        <title>{`${dictionary.meta.error} | ${STORE_NAME}`}</title>
        <I18nProvider locale={locale} dictionary={dictionary}>
          <main>
            <ErrorMessage retry={retry} />
          </main>
        </I18nProvider>
      </body>
    </html>
  )
}
