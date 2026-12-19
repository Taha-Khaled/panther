'use client'

import { ShoppingBag, Zap } from 'lucide-react'
import { useRouter } from 'next/navigation'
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
  const [pendingButton, setPendingButton] = useState<'add' | 'order'>('add')
  const router = useRouter()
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
    setPendingButton('add')
    if (mode === 'customer') {
      addForCustomer(variant.id)
      return
    }
    const result = addToGuestCart({ variantId: variant.id, slug, quantity }, variant.maxQuantity)
    if (result.kind === 'added') trackAdded(quantity)
    setMessage(guestMessage(result, i18n))
  }

  /** "Order now": adds to the cart like "Add to cart", then goes straight to checkout. */
  const orderNow = () => {
    if (!variant) return
    setMessage(null)
    setPendingButton('order')
    const variantId = variant.id
    if (mode === 'customer') {
      startTransition(async () => {
        const result = await addToCartAction({ variantId, quantity, returnPath: `/products/${slug}` })
        if (!result.ok) {
          setMessage(result.message)
          return
        }
        trackAdded(quantity)
        router.push('/checkout')
      })
      return
    }
    const result = addToGuestCart({ variantId, slug, quantity }, variant.maxQuantity)
    if (result.kind === 'added') trackAdded(quantity)
    // Already in the cart (at its limit or capped) still goes to checkout; a full cart cannot.
    if (result.kind === 'cartFull') {
      setMessage(guestMessage(result, i18n))
      return
    }
    startTransition(() => router.push('/checkout'))
  }

  const busy = pending ? pendingButton : null

  return (
    <div className="flex flex-col gap-2">
      <Button size="lg" className="h-11" disabled={!variant || pending} loading={busy === 'add'} onClick={add}>
        {busy !== 'add' && <ShoppingBag aria-hidden="true" />}
        {t.product.addToCart}
      </Button>
      <Button size="lg" variant="outline" className="h-11" disabled={!variant || pending} loading={busy === 'order'} onClick={orderNow}>
        {busy !== 'order' && <Zap aria-hidden="true" />}
        {t.guestCheckout.orderNow}
      </Button>
      {!variant && <p className="text-sm text-muted-foreground">{t.product.chooseSizeToAdd}</p>}
      <p role="status" className="min-h-5 text-sm">
        {message}
      </p>
    </div>
  )
}
