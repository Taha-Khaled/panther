import type { Governorate } from '@/lib/api/types'

// A few of the 27 governorates, in the API's display order. Cairo's fee matches the old flat fee
// (SHIPPING_FEE = 50), so totals in older acceptance criteria (600 + 50 = 650) still hold.

export const CAIRO: Governorate = { id: 1, nameEn: 'Cairo', nameAr: 'القاهرة', shippingFee: 50 }
export const GIZA: Governorate = { id: 2, nameEn: 'Giza', nameAr: 'الجيزة', shippingFee: 55 }
export const ALEXANDRIA: Governorate = { id: 3, nameEn: 'Alexandria', nameAr: 'الإسكندرية', shippingFee: 65 }
export const ASWAN: Governorate = { id: 4, nameEn: 'Aswan', nameAr: 'أسوان', shippingFee: 120.5 }

export const governorates: readonly Governorate[] = [CAIRO, GIZA, ALEXANDRIA, ASWAN]
