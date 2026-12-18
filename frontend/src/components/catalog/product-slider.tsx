'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { type ReactNode, useCallback, useEffect, useId, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n/client'

interface ProductSliderProps {
  title: string
  /** One `<li>` per product (server-rendered cards). */
  children: ReactNode
}

/** Edges within a pixel count as reached (fractional scroll positions). */
const EDGE = 1

function prefersReducedMotion() {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * A horizontally scrolling row of products with CSS scroll snap: swipe on touch screens and
 * trackpads, previous/next buttons on larger screens. Works left-to-right and right-to-left
 * (`scrollLeft` is negative in RTL, so positions are compared by magnitude).
 */
export function ProductSlider({ title, children }: Readonly<ProductSliderProps>) {
  const headingId = useId()
  const t = useT()
  const listRef = useRef<HTMLUListElement>(null)
  const [atStart, setAtStart] = useState(true)
  const [atEnd, setAtEnd] = useState(false)

  const update = useCallback(() => {
    const list = listRef.current
    /* v8 ignore next -- the list is always mounted when this runs */
    if (!list) return
    const position = Math.abs(list.scrollLeft)
    const max = list.scrollWidth - list.clientWidth
    setAtStart(position <= EDGE)
    setAtEnd(position >= max - EDGE)
  }, [])

  useEffect(() => {
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [update])

  /** Scrolls one view toward the inline end (`1`) or start (`-1`). */
  const scrollByView = (towardEnd: 1 | -1) => {
    const list = listRef.current
    /* v8 ignore next -- the buttons exist only with the list */
    if (!list) return
    const rtl = getComputedStyle(list).direction === 'rtl'
    list.scrollBy({
      left: towardEnd * list.clientWidth * (rtl ? -1 : 1),
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    })
  }

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <h2 id={headingId} className="text-xl font-semibold">
          {title}
        </h2>
        <div className="hidden gap-2 sm:flex">
          <Button type="button" variant="outline" size="icon" aria-label={t.slider.previous} disabled={atStart} onClick={() => scrollByView(-1)}>
            <ChevronLeft aria-hidden="true" className="rtl:rotate-180" />
          </Button>
          <Button type="button" variant="outline" size="icon" aria-label={t.slider.next} disabled={atEnd} onClick={() => scrollByView(1)}>
            <ChevronRight aria-hidden="true" className="rtl:rotate-180" />
          </Button>
        </div>
      </div>
      <ul
        ref={listRef}
        onScroll={update}
        className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain pb-2 *:w-[45%] *:shrink-0 *:snap-start sm:*:w-[30%] lg:*:w-[calc((100%-3rem)/4)]"
      >
        {children}
      </ul>
    </section>
  )
}
