import { createElement, Fragment, type ReactNode } from 'react'
import { formatCairoDate } from '@/lib/format/date'
import { formatMoney } from '@/lib/format/money'
import { type Direction, dir, type Locale } from './config'
import type { Dictionary } from './dictionaries/en'

// Message helpers. Pure (no server or browser APIs), so the server and the I18nProvider share them.

/**
 * A message that depends on a count. English uses `one` and `other`; Arabic also `zero`, `two`, `few`
 * (3–10) and `many` (11–99), chosen by the CLDR rules (Intl.PluralRules). A missing form uses `other`.
 */
export interface PluralForms {
  zero?: string
  one: string
  two?: string
  few?: string
  many?: string
  other: string
}

export type Vars = Record<string, string | number>

const PLACEHOLDER = /\{(\w+)\}/g

/** Fills `{name}` placeholders; unknown ones are left as they are. */
export function interpolate(template: string, vars: Vars = {}): string {
  return template.replace(PLACEHOLDER, (match, name: string) => (name in vars ? String(vars[name]) : match))
}

/**
 * Fills placeholders with React nodes (e.g. an order number in `<bdi>`), keeping the text around
 * them. Returns a fragment.
 */
export function interpolateNodes(template: string, vars: Record<string, ReactNode>): ReactNode {
  const parts = template.split(PLACEHOLDER)
  // split with one capture group: even indexes are text, odd ones placeholder names.
  const children = parts.map((part, index) => (index % 2 === 0 ? part : part in vars ? vars[part] : `{${part}}`))
  return createElement(Fragment, null, ...children)
}

const pluralRules = new Map<Locale, Intl.PluralRules>()

function rulesFor(locale: Locale): Intl.PluralRules {
  let rules = pluralRules.get(locale)
  if (!rules) {
    rules = new Intl.PluralRules(locale)
    pluralRules.set(locale, rules)
  }
  return rules
}

/** The form for `count` with `{count}` (and any other vars) filled in. */
export function plural(locale: Locale, forms: PluralForms, count: number, vars: Vars = {}): string {
  const category = rulesFor(locale).select(count) as keyof PluralForms
  const template = forms[category] ?? forms.other
  return interpolate(template, { count, ...vars })
}

/** Everything a component needs to show text in one language. */
export interface I18n {
  locale: Locale
  dir: Direction
  t: Dictionary
  format: (template: string, vars?: Vars) => string
  plural: (forms: PluralForms, count: number, vars?: Vars) => string
  money: (amount: number) => string
  date: (value: string | Date) => string
}

export function createI18n(locale: Locale, dictionary: Dictionary): I18n {
  return {
    locale,
    dir: dir(locale),
    t: dictionary,
    format: interpolate,
    plural: (forms, count, vars) => plural(locale, forms, count, vars),
    money: (amount) => formatMoney(amount, locale),
    date: (value) => formatCairoDate(value, locale),
  }
}
