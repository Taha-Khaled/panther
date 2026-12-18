'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'
import { type PixelEvent as PixelEventName, type PixelParams, trackPixel } from '@/lib/meta-pixel'

/** One PageView per route, including the first load (the base script sends none). */
export function MetaPixelPageView() {
  const pathname = usePathname()
  useEffect(() => {
    trackPixel('PageView')
  }, [pathname])
  return null
}

interface PixelEventProps {
  event: PixelEventName
  params?: PixelParams
  /** Meta's deduplication id; with `once`, also the key that stops a repeat in this browser tab. */
  eventId?: string
  /** Send at most once per eventId in this tab (e.g. a Purchase when the thank-you page is reloaded). */
  once?: boolean
}

/** Sends one event when a page renders. */
export function PixelEvent({ event, params, eventId, once = false }: Readonly<PixelEventProps>) {
  const key = JSON.stringify([event, params, eventId])
  useEffect(() => {
    if (once && eventId) {
      const storageKey = `pixel:${event}:${eventId}`
      try {
        if (sessionStorage.getItem(storageKey)) return
        sessionStorage.setItem(storageKey, '1')
      } catch {
        // Storage blocked: send anyway; Meta deduplicates by eventId.
      }
    }
    trackPixel(event, params, eventId)
    // `key` covers event, params and eventId.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, once])
  return null
}
