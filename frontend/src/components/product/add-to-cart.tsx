'use client'

import { ShoppingBag } from 'lucide-react'
import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/i18n/client'
import type { I18n } from '@/i18n/format'
import { addToCartAction } from '@/lib/cart/actions'
import { addToGuestCart } from '@/lib/cart/guest-cart-store'
import type { AddResult } from '@/lib/cart/guest-lines'
import { PIXEL_CURRENCY, trackPixel } from '@/lib/meta-pixel'

/**
 * Which cart the product page adds to: visitors the browser's guest cart, customers the server cart
 * (spec FR-002, FR-006), admins none (FR-003).
 */
export type CartMode = 'guest' | 'customer' | 'none'

interface AddToCartProps {
  mode: CartMode
  slug: string
  /** For the ad pixel's AddToCart event; no event when omitted. */
  product?: { id: number; name: string; price: number }
  /** The chosen variant when a color and an in-stock size are selected; otherwise null. */
  variant: { id: number; maxQuantity: number } | null
  quantity: number
}

function guestMessage({ kind, limit }: AddResult, { t, format }: I18n): string {
  switch (kind) {
    case 'added':
      return t.product.added
    case 'capped':
      return format(t.product.capped, { limit })
    case 'atLimit':
      return format(t.product.atLimit, { limit })
    default:
      return t.product.cartFull
  }
}

/** Usable once a color and an in-stock size are chosen (spec FR-004, FR-005). */
export function AddToCart({ mode, slug, product, variant, quantity }: Readonly<AddToCartProps>) {
  const [message, setMessage] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const i18n = useI18n()
  const { t } = i18n
  if (mode === 'none') return null

  const trackAdded = (units: number) => {
    if (!product || units <= 0) return
    trackPixel('AddToCart', {
      content_ids: [String(product.id)],
      content_name: product.name,
      content_type: 'product',
      contents: [{ id: String(product.id), quantity: units }],
      value: product.price * units,
      currency: PIXEL_CURRENCY,
    })
  }

  const addForCustomer = (variantId: number) => {
    startTransition(async () => {
      const result = await addToCartAction({ variantId, quantity, returnPath: `/products/${slug}` })
      if (result.ok) trackAdded(quantity)
      setMessage(result.ok ? t.product.added : result.message)
    })
  }

  const add = () => {
    if (!variant) return
    setMessage(null)
    if (mode === 'customer') {
      addForCustomer(variant.id)
      return
    }
    const result = addToGuestCart({ variantId: variant.id, slug, quantity }, variant.maxQuantity)
    if (result.kind === 'added') trackAdded(quantity)
    setMessage(guestMessage(result, i18n))
  }

  return (
    <div className="flex flex-col gap-2">
      <Button size="lg" className="h-11" disabled={!variant || pending} onClick={add}>
        <ShoppingBag aria-hidden="true" />
        {t.product.addToCart}
      </Button>
      {!variant && <p className="text-sm text-muted-foreground">{t.product.chooseSizeToAdd}</p>}
      <p role="status" className="min-h-5 text-sm">
        {message}
      </p>
    </div>
  )
}
