/**
 * Meta (Facebook) Pixel for ad tracking. Off unless NEXT_PUBLIC_META_PIXEL_ID is set at build time.
 * The base script only loads fbq and calls `init`; page views are sent by MetaPixelPageView so
 * client-side navigations count too.
 */

export const PIXEL_CURRENCY = 'EGP'

export type PixelEvent = 'PageView' | 'ViewContent' | 'AddToCart' | 'InitiateCheckout' | 'Purchase'

export type PixelParams = Record<string, string | number | string[] | Record<string, string | number>[]>

type Fbq = (command: 'track', event: PixelEvent, params?: PixelParams, options?: { eventID: string }) => void

/** The configured Pixel ID (digits only), or null when the pixel is off. */
export function metaPixelId(value: string | undefined = process.env.NEXT_PUBLIC_META_PIXEL_ID): string | null {
  const id = value?.trim()
  return id && /^\d+$/.test(id) ? id : null
}

/** Meta's standard loader, with `init` and no automatic PageView. */
export function pixelBaseScript(id: string): string {
  return (
    "!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?" +
    'n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;' +
    "n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;" +
    't.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,' +
    `document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${id}');`
  )
}

/** Sends an event when the pixel is loaded on the page; does nothing otherwise. */
export function trackPixel(event: PixelEvent, params?: PixelParams, eventId?: string): void {
  if (typeof window === 'undefined') return
  const fbq = (window as unknown as { fbq?: Fbq }).fbq
  if (typeof fbq !== 'function') return
  if (eventId) fbq('track', event, params, { eventID: eventId })
  else fbq('track', event, params)
}
