'use client'

import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n/client'

interface EmptyResultsProps {
  message?: string
  actionHref?: string
  actionLabel?: string
}

/** No products: by default for a search or filters that match nothing. */
export function EmptyResults({ message, actionHref = '/products', actionLabel }: Readonly<EmptyResultsProps>) {
  const t = useT()
  return (
    <section className="flex flex-col items-center gap-3 rounded-lg border border-dashed px-4 py-16 text-center">
      <h2 className="text-lg font-semibold">{t.catalog.noProducts}</h2>
      <p className="text-muted-foreground">{message ?? t.catalog.noProductsHint}</p>
      <Button asChild variant="outline">
        <Link href={actionHref}>{actionLabel ?? t.catalog.clearFilters}</Link>
      </Button>
    </section>
  )
}
