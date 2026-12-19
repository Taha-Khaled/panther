import { PixelEvent } from '@/components/analytics/meta-pixel'
import type { OrderDetails } from '@/lib/api/types'
import { PIXEL_CURRENCY } from '@/lib/meta-pixel'

/**
 * The ad pixel's Purchase for a just-placed order. Once per order in this tab, so reloading the
 * thank-you page is not a second sale.
 */
export function PurchasePixel({ order }: Readonly<{ order: OrderDetails }>) {
  return (
    <PixelEvent
      event="Purchase"
      eventId={`order-${order.id}`}
      once
      params={{
        value: order.total,
        currency: PIXEL_CURRENCY,
        content_type: 'product',
        num_items: order.items.reduce((units, item) => units + item.quantity, 0),
        contents: order.items.map((item) => ({ id: String(item.productVariantId), quantity: item.quantity, item_price: item.unitPrice })),
      }}
    />
  )
}
