'use client'

import { createContext, type ReactNode, useContext, useMemo } from 'react'
import type { Locale } from './config'
import { type Dictionary, en } from './dictionaries/en'
import { createI18n, type I18n } from './format'

// Text for Client Components. The root layout passes the visitor's dictionary in (the Arabic one is
// never bundled for the browser); the admin area uses it too (`t.admin`). English is the fallback
// outside a provider, e.g. in a component test.

const I18nContext = createContext<I18n>(createI18n('en', en))

interface I18nProviderProps {
  locale: Locale
  dictionary: Dictionary
  children: ReactNode
}

export function I18nProvider({ locale, dictionary, children }: Readonly<I18nProviderProps>) {
  const value = useMemo(() => createI18n(locale, dictionary), [locale, dictionary])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

/** Text, plurals and money/date formatting in the visitor's language. */
export function useI18n(): I18n {
  return useContext(I18nContext)
}

/** The visitor's dictionary. */
export function useT(): Dictionary {
  return useContext(I18nContext).t
}

export function useLocale(): Locale {
  return useContext(I18nContext).locale
}
