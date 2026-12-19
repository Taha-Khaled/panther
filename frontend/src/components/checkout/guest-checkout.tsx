'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { PixelEvent } from '@/components/analytics/meta-pixel'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/i18n/client'
import type { I18n } from '@/i18n/format'
import type { Governorate } from '@/lib/api/types'
import type { CartLineView, CartView } from '@/lib/cart/cart-view'
import { resolveGuestCartAction } from '@/lib/cart/guest-actions'
import { clearGuestCart, removeFromGuestCart, setGuestQuantity, useGuestCart } from '@/lib/cart/guest-cart-store'
import type { GuestLine } from '@/lib/cart/guest-lines'
import { PIXEL_CURRENCY, type PixelParams } from '@/lib/meta-pixel'
import type { ChangedItem, PlaceOrderFailure } from '@/lib/orders/actions'
import { type GuestChangedLine, placeGuestOrderAction } from '@/lib/orders/guest-actions'
import type { CheckoutInput } from '@/lib/validation/checkout-schema'
import { CheckoutView } from './checkout-view'

// Checkout for visitors, without an account (guest checkout). The cart lives in the browser: it is
// resolved by the store's server like on the cart page, then sent with the shipping details. On
// success the browser's cart is emptied and the order's own page opens (`/order/{token}`).

type Resolved = { lines: readonly GuestLine[]; cart: CartView | null }

const noSubscription = () => () => {}

/** False during server rendering and hydration, when the browser's cart cannot be read yet. */
function useHydrated(): boolean {
  return useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  )
}

/** Changes the browser's cart to what the API can still sell: fewer units, or the line removed. */
function adjustGuestCart(changed: readonly GuestChangedLine[]): void {
  for (const line of changed) {
    if (line.status === 'quantityReduced' && line.maxQuantity > 0) setGuestQuantity(line.variantId, line.maxQuantity)
    else removeFromGuestCart(line.variantId)
  }
}

function namedChanges(changed: readonly GuestChangedLine[], lines: readonly CartLineView[], { t }: I18n): ChangedItem[] {
  return changed.map(({ variantId, status, maxQuantity }) => {
    const line = lines.find((l) => l.variantId === variantId)
    return {
      name: line?.productName ?? t.common.anItem,
      colorName: line?.colorName ?? null,
      sizeName: line?.sizeName ?? null,
      status,
      maxQuantity,
    }
  })
}

function initiateCheckoutParams(cart: CartView): PixelParams {
  return { value: cart.subtotal, currency: PIXEL_CURRENCY, num_items: cart.unitCount }
}

function Message({ children }: Readonly<{ children: string }>) {
  return (
    <p role="status" className="text-muted-foreground">
      {children}
    </p>
  )
}

export function GuestCheckout({ governorates }: Readonly<{ governorates: readonly Governorate[] }>) {
  const hydrated = useHydrated()
  const lines = useGuestCart()
  const router = useRouter()
  const i18n = useI18n()
  const { t } = i18n
  const [resolved, setResolved] = useState<Resolved | null>(null)
  const [pixel, setPixel] = useState<PixelParams | null>(null)
  const [placed, setPlaced] = useState(false)
  // Read by the effects: once the order is placed, the emptied cart must not send the visitor to /cart.
  const placedRef = useRef(false)

  useEffect(() => {
    if (!hydrated || placedRef.current) return
    if (lines.length === 0) {
      router.replace('/cart?notice=empty')
      return
    }
    let current = true
    resolveGuestCartAction(lines).then((result) => {
      if (!current || placedRef.current) return
      const cart = result.ok ? result.cart : null
      // Lines that cannot be bought are fixed on the cart page first, as for customers.
      if (cart && !cart.lines.every((line) => line.status === 'available')) {
        router.replace('/cart?notice=unavailable')
        return
      }
      setResolved({ lines, cart })
      if (cart) setPixel((params) => params ?? initiateCheckoutParams(cart))
    })
    return () => {
      current = false
    }
  }, [hydrated, lines, router])

  if (placed) return <Message>{t.guestCheckout.redirecting}</Message>
  if (!resolved) return <Message>{t.guestCheckout.loading}</Message>
  if (!resolved.cart) {
    return (
      <div className="flex flex-col items-start gap-4 rounded-lg border p-6">
        <p role="alert">{t.guestCheckout.loadError}</p>
        <Button asChild variant="outline">
          <Link href="/cart">{t.guestCheckout.backToCart}</Link>
        </Button>
      </div>
    )
  }

  const cart = resolved.cart
  const submit = async (values: CheckoutInput): Promise<PlaceOrderFailure | undefined> => {
    const result = await placeGuestOrderAction(values, resolved.lines)
    if (result.ok) {
      placedRef.current = true
      setPlaced(true)
      clearGuestCart()
      router.replace(`/order/${encodeURIComponent(result.accessToken)}?placed=1`)
      return undefined
    }
    if ('cartEmpty' in result) {
      router.replace('/cart?notice=empty')
      return undefined
    }
    if ('changedLines' in result) {
      adjustGuestCart(result.changedLines)
      return { ok: false, changedItems: namedChanges(result.changedLines, cart.lines, i18n), adjusted: true }
    }
    return result
  }

  return (
    <>
      {pixel && <PixelEvent event="InitiateCheckout" params={pixel} />}
      <CheckoutView
        lines={cart.lines}
        subtotal={cart.subtotal}
        governorates={governorates}
        defaultName=""
        submit={submit}
        busy={resolved.lines !== lines}
      />
    </>
  )
}
