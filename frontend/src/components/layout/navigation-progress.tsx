'use client'

import { usePathname, useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useState } from 'react'
import { useT } from '@/i18n/client'

// A thin bar at the top of the window while a page loads (no library). The App Router has no
// navigation events, so the bar starts on a click on a link to another page of the store, or on a
// GET form sent (the admin filters), and stops when the address changes, or after a while in case
// the navigation never happened.

/** The bar gives up after this long. */
export const GIVE_UP_MS = 15_000

const here = () => `${window.location.pathname}${window.location.search}`

/** The address a click goes to inside the store, or null when it is not a page change. */
export function navigationTarget(event: MouseEvent): string | null {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null
  const anchor = (event.target as Element | null)?.closest?.('a[href]')
  if (!(anchor instanceof HTMLAnchorElement)) return null
  if ((anchor.target && anchor.target !== '_self') || anchor.hasAttribute('download')) return null
  const url = new URL(anchor.href, window.location.href)
  if (url.origin !== window.location.origin) return null
  const target = `${url.pathname}${url.search}`
  return target === here() ? null : target
}

function ProgressBar() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const t = useT()
  const current = `${pathname ?? ''}?${searchParams?.toString() ?? ''}`
  // The address the navigation started from: the bar shows until the address is another one.
  const [startedAt, setStartedAt] = useState<string | null>(null)
  const active = startedAt !== null && startedAt === current

  useEffect(() => {
    const start = () => setStartedAt(current)
    const onClick = (event: MouseEvent) => {
      if (navigationTarget(event)) start()
    }
    const onSubmit = (event: SubmitEvent) => {
      const form = event.target
      if (!event.defaultPrevented && form instanceof HTMLFormElement && form.method === 'get') start()
    }
    // Clicks in the capture phase: a Link prevents the default before the event bubbles up.
    document.addEventListener('click', onClick, true)
    document.addEventListener('submit', onSubmit)
    return () => {
      document.removeEventListener('click', onClick, true)
      document.removeEventListener('submit', onSubmit)
    }
  }, [current])

  useEffect(() => {
    if (!active) return
    const timer = window.setTimeout(() => setStartedAt(null), GIVE_UP_MS)
    return () => window.clearTimeout(timer)
  }, [active])

  if (!active) return null
  return (
    <div
      role="progressbar"
      aria-label={t.loading.navigation}
      className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-0.5 overflow-hidden"
    >
      <div className="nav-progress h-full bg-primary ltr:origin-left rtl:origin-right" />
    </div>
  )
}

/** The navigation bar; reading the address needs a Suspense boundary for pages rendered ahead. */
export function NavigationProgress() {
  return (
    <Suspense fallback={null}>
      <ProgressBar />
    </Suspense>
  )
}
