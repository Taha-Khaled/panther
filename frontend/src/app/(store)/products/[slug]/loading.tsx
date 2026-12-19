import { PageSkeleton } from '@/components/layout/page-skeleton'

/** Shown while the page renders on the server. */
export default function Loading() {
  return <PageSkeleton kind="product" />
}
