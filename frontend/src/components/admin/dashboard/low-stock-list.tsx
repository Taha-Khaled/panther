'use client'

import Link from 'next/link'
import { useI18n } from '@/i18n/client'
import type { DashboardStats } from '@/lib/api/admin/types'

/**
 * Variants at or below the API's low-stock threshold. The API gives no product id here, so each row
 * links to the product list searched by its SKU, which shows exactly its product (spec FR-010).
 */
export function LowStockList({ items }: Readonly<{ items: DashboardStats['lowStockVariants'] }>) {
  const { t, format } = useI18n()
  const text = t.admin.dashboard
  return (
    <section aria-labelledby="low-stock" className="flex flex-col gap-3 rounded-lg border p-4">
      <h2 id="low-stock" className="font-semibold">
        {text.lowStock}
      </h2>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{text.noLowStock}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((item) => (
            <li key={item.variantId} className="flex justify-between gap-4 text-sm">
              <Link href={`/admin/products?search=${encodeURIComponent(item.sku)}`} className="flex flex-col hover:underline">
                <span>{item.productName}</span>
                <span className="text-muted-foreground">
                  {item.colorName} / {item.sizeName} · <bdi>{item.sku}</bdi>
                </span>
              </Link>
              <span className="tabular-nums">{format(text.left, { count: item.stock })}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
