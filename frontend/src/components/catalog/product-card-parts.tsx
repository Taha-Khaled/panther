'use client'

import { Badge } from '@/components/ui/badge'
import { useI18n, useT } from '@/i18n/client'
import type { ProductSummary } from '@/lib/api/types'

// The text parts of a product card. The card itself stays a Server Component (it resolves image URLs
// with the server's configuration); these read the visitor's language.

export function OutOfStockBadge() {
  const t = useT()
  return (
    <Badge variant="secondary" className="absolute start-2 top-2">
      {t.catalog.outOfStock}
    </Badge>
  )
}

/** One dot per color; the list is named with the color names for screen readers. */
export function ColorSwatches({ colors }: Readonly<{ colors: ProductSummary['colors'] }>) {
  const { t, format } = useI18n()
  if (colors.length === 0) return null
  const names = colors.map((color) => color.name).join(t.common.listSeparator)
  return (
    <ul className="flex gap-1.5" aria-label={format(t.catalog.colorsOf, { colors: names })}>
      {colors.map((color) => (
        <li
          key={color.name}
          title={color.name}
          className="size-4 rounded-full border border-border"
          style={{ backgroundColor: color.hexCode }}
        />
      ))}
    </ul>
  )
}
