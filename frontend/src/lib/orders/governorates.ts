import type { Locale } from '@/i18n/config'
import type { Governorate } from '@/lib/api/types'

/** The governorate's name in the visitor's language: Arabic for `ar`, English otherwise. */
export function governorateName(governorate: Pick<Governorate, 'nameEn' | 'nameAr'>, locale: Locale): string {
  return locale === 'ar' ? governorate.nameAr : governorate.nameEn
}

/** The shipping fee of the governorate with this id; null when none is chosen or it is unknown. */
export function shippingFeeOf(governorates: readonly Governorate[], id: number | null): number | null {
  if (id === null) return null
  return governorates.find((governorate) => governorate.id === id)?.shippingFee ?? null
}
