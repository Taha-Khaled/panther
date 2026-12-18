'use client'

import { useI18n } from '@/i18n/client'
import { cn } from '@/lib/utils'

interface PriceProps {
  price: number
  /** The price before the discount; null or not above `price` means no discount. */
  compareAtPrice?: number | null
  /** `lg` on the product page, `sm` on cards. */
  size?: 'sm' | 'lg'
  className?: string
}

/** Rounded percent off, e.g. 500 → 400 is 20. */
export function discountPercent(price: number, compareAtPrice: number): number {
  return Math.round((1 - price / compareAtPrice) * 100)
}

/** The price; with a discount also the old price struck through and the percent off. */
export function Price({ price, compareAtPrice = null, size = 'sm', className }: Readonly<PriceProps>) {
  const { t, money } = useI18n()
  const textSize = size === 'lg' ? 'text-xl' : 'text-sm'
  if (compareAtPrice === null || compareAtPrice <= price) {
    return <p className={cn(textSize, 'font-semibold', className)}>{money(price)}</p>
  }

  const percent = discountPercent(price, compareAtPrice)
  return (
    <p className={cn('flex flex-wrap items-baseline gap-x-2 gap-y-1', textSize, className)}>
      <span className="font-semibold text-destructive">
        <span className="sr-only">{t.catalog.salePrice} </span>
        {money(price)}
      </span>
      <s className={cn('text-muted-foreground', size === 'lg' ? 'text-base' : 'text-xs')}>
        <span className="sr-only">{t.catalog.originalPrice} </span>
        {money(compareAtPrice)}
      </s>
      {percent > 0 && (
        <span dir="ltr" className="rounded-md bg-destructive/10 px-1.5 py-0.5 text-xs font-semibold text-destructive">
          -{percent}%
        </span>
      )}
    </p>
  )
}
