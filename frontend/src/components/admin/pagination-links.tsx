'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/i18n/client'

interface PaginationLinksProps {
  page: number
  totalPages: number
  previousHref: string | null
  nextHref: string | null
}

/** The admin lists' previous / next links; the arrows point the reading direction's way. */
export function PaginationLinks({ page, totalPages, previousHref, nextHref }: Readonly<PaginationLinksProps>) {
  const { t, format } = useI18n()
  const text = t.admin.common
  return (
    <nav aria-label={text.pagination} className="flex items-center justify-center gap-3">
      {previousHref && (
        <Button asChild variant="outline">
          <Link href={previousHref}>
            <ChevronLeft aria-hidden="true" className="rtl:rotate-180" />
            {text.previous}
          </Link>
        </Button>
      )}
      <p className="text-sm text-muted-foreground">{format(text.pageOf, { page, total: totalPages })}</p>
      {nextHref && (
        <Button asChild variant="outline">
          <Link href={nextHref}>
            {text.next}
            <ChevronRight aria-hidden="true" className="rtl:rotate-180" />
          </Link>
        </Button>
      )}
    </nav>
  )
}
