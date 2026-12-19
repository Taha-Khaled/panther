import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'
import { PixelEvent } from '@/components/analytics/meta-pixel'
import { CheckoutView } from '@/components/checkout/checkout-view'
import { GuestCheckout } from '@/components/checkout/guest-checkout'
import { getI18n } from '@/i18n/server'
import { getGovernorates } from '@/lib/api/governorates'
import { getSession } from '@/lib/auth/session'
import { fromServerCart } from '@/lib/cart/cart-view'
import { loadCartForPage } from '@/lib/cart/load-cart'
import { getConfig } from '@/lib/config'
import { PIXEL_CURRENCY } from '@/lib/meta-pixel'

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.meta.checkout }
}

const CHECKOUT_PATH = '/checkout'

/**
 * Checkout for everyone but admins (the proxy sends them to /admin; the page checks again).
 * Visitors order without an account from the browser's cart (guest checkout); customers from their
 * server cart, which goes back to /cart with a message when it is empty or cannot be checked out.
 * The governorate chosen in the form decides the shipping fee.
 */
export default async function CheckoutPage() {
  const session = await getSession()
  if (session?.user.role === 'Admin') redirect('/admin')

  const [governorates, { t }] = await Promise.all([getGovernorates(), getI18n()])
  const page = (content: ReactNode) => (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6 py-6">
      <h1 className="text-2xl font-semibold">{t.checkout.title}</h1>
      {content}
    </section>
  )

  if (!session) return page(<GuestCheckout governorates={governorates} />)

  const loaded = await loadCartForPage(CHECKOUT_PATH)
  const cart = fromServerCart(loaded, getConfig().imagesBaseUrl)
  if (cart.lines.length === 0) redirect('/cart?notice=empty')
  if (!cart.shipping?.canCheckout) redirect('/cart?notice=unavailable')

  return page(
    <>
      <PixelEvent event="InitiateCheckout" params={{ value: loaded.subtotal, currency: PIXEL_CURRENCY, num_items: cart.unitCount }} />
      <CheckoutView lines={cart.lines} subtotal={cart.subtotal} governorates={governorates} defaultName={session.user.fullName} />
    </>,
  )
}
