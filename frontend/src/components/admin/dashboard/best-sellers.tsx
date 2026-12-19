'use client'

import Link from 'next/link'
import { useI18n } from '@/i18n/client'
import type { DashboardStats } from '@/lib/api/admin/types'

/** Best sellers for the range (non-cancelled orders, the API's rule), each linking to its product. */
export function BestSellers({ items }: Readonly<{ items: DashboardStats['bestSellers'] }>) {
  const { t, format } = useI18n()
  const text = t.admin.dashboard
  return (
    <section aria-labelledby="best-sellers" className="flex flex-col gap-3 rounded-lg border p-4">
      <h2 id="best-sellers" className="font-semibold">
        {text.bestSellers}
      </h2>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{text.noSales}</p>
      ) : (
        <ol className="flex flex-col gap-2">
          {items.map((item) => (
            <li key={item.productId} className="flex justify-between gap-4 text-sm">
              <Link href={`/admin/products/${item.productId}`} className="hover:underline">
                {item.productName}
              </Link>
              <span className="tabular-nums">{format(text.sold, { count: item.unitsSold })}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
