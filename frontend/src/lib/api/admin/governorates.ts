import 'server-only'
import { apiFetch } from '../client'
import type { Governorate } from '../types'

// Shipping fees per governorate (admin). Errors are thrown as `ApiError`.

export function getAdminGovernorates(): Promise<Governorate[]> {
  return apiFetch<Governorate[]>('/api/admin/governorates', { auth: true })
}

/** Sets one governorate's shipping fee; returns the updated governorate. */
export function updateGovernorateFee(id: number, shippingFee: number): Promise<Governorate> {
  return apiFetch<Governorate>(`/api/admin/governorates/${id}`, { method: 'PUT', body: { shippingFee }, auth: true })
}
