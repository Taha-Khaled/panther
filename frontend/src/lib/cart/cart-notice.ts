import { z } from 'zod'

// Messages for redirects to /cart (specs/006-frontend-shopping/data-model.md "URL state", `notice`;
// research R8). Unknown values are ignored. Pure: the cart page parses, CartNotice shows the text.

const cartNoticeSchema = z.enum(['empty', 'unavailable']).optional().catch(undefined)

export type CartNoticeKind = 'empty' | 'unavailable'

export function parseCartNotice(value: unknown): CartNoticeKind | undefined {
  return cartNoticeSchema.parse(value)
}
