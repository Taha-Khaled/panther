import { type Dictionary, en } from '@/i18n/dictionaries/en'

// The admin area's text (`t.admin`, see i18n/dictionaries/admin-en.ts). Pure: the forms build their
// schemas with it in the browser and the Server Actions again on the server, each in the admin's
// language. Without a language (unit tests, defaults) the English text is used.

export type AdminText = Dictionary['admin']
export type AdminValidation = AdminText['validation']

export const EN_ADMIN: AdminText = en.admin

/** Builds a value (a schema, a message table) from one language's text, once per dictionary. */
export function perLanguage<Text extends object, Value>(build: (text: Text) => Value): (text: Text) => Value {
  const built = new WeakMap<Text, Value>()
  return (text) => {
    let value = built.get(text)
    if (value === undefined) {
      value = build(text)
      built.set(text, value)
    }
    return value
  }
}
