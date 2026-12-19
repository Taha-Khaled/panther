import 'server-only'
import { apiFetch } from './client'
import type { Governorate } from './types'

// Egypt's governorates and their shipping fees (anonymous). The checkout form lists them; the fee of
// the chosen one is added to the order. Errors are thrown as `ApiError`.

/** All governorates, in the API's display order. */
export function getGovernorates(): Promise<Governorate[]> {
  return apiFetch<Governorate[]>('/api/governorates')
}
