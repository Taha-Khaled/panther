'use client'

import { useT } from '@/i18n/client'
import { cn } from '@/lib/utils'

// Placeholders shown by the routes' `loading.tsx` while a page is rendered on the server.

export type SkeletonKind = 'grid' | 'product' | 'list'

function Block({ className }: Readonly<{ className?: string }>) {
  return <div className={cn('animate-pulse rounded-md bg-muted', className)} />
}

function GridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: 8 }, (_, index) => (
        <div key={index} className="flex flex-col gap-2">
          <Block className="aspect-[3/4] w-full" />
          <Block className="h-4 w-3/4" />
          <Block className="h-4 w-1/3" />
        </div>
      ))}
    </div>
  )
}

function ProductSkeleton() {
  return (
    <div className="grid gap-8 md:grid-cols-2">
      <Block className="aspect-[3/4] w-full" />
      <div className="flex flex-col gap-4">
        <Block className="h-8 w-2/3" />
        <Block className="h-6 w-1/4" />
        <Block className="h-24 w-full" />
        <Block className="h-11 w-full sm:w-48" />
      </div>
    </div>
  )
}

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      {Array.from({ length: 5 }, (_, index) => (
        <Block key={index} className="h-14 w-full" />
      ))}
    </div>
  )
}

/** A page-shaped placeholder, announced as "Loading…" to screen readers. */
export function PageSkeleton({ kind = 'list' }: Readonly<{ kind?: SkeletonKind }>) {
  const t = useT()
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-6" data-skeleton={kind}>
      <span className="sr-only">{t.loading.page}</span>
      <Block className="h-8 w-48" />
      {kind === 'grid' && <GridSkeleton />}
      {kind === 'product' && <ProductSkeleton />}
      {kind === 'list' && <ListSkeleton />}
    </div>
  )
}
