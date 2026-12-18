'use client'

import Link from 'next/link'
import { useT } from '@/i18n/client'
import type { CategoryNode } from '@/lib/api/types'
import { categoryHref } from '@/lib/catalog/product-query'
import { STORE_NAME } from '@/lib/site'
import { SocialLinks } from './social-links'

export function SiteFooter({ categories = [] }: Readonly<{ categories?: CategoryNode[] }>) {
  const t = useT()
  return (
    <footer className="mt-12 border-t bg-muted/40">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:justify-between">
        <div className="flex flex-col gap-3">
          <div>
            <p className="font-semibold text-foreground">{STORE_NAME}</p>
            <p>{t.footer.tagline}</p>
          </div>
          <SocialLinks />
        </div>
        <nav aria-label={t.footer.navigation}>
          <ul className="flex flex-wrap gap-x-4 gap-y-2">
            <li>
              <Link href="/products" className="hover:text-foreground">
                {t.footer.allProducts}
              </Link>
            </li>
            {categories.flatMap((parent) => parent.children).map((category) => (
              <li key={category.slug}>
                <Link href={categoryHref(category.slug)} className="hover:text-foreground">
                  {category.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  )
}
