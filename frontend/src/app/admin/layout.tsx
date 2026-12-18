import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'
import { AdminNav } from '@/components/admin/admin-nav'
import { I18nProvider } from '@/i18n/client'
import { en } from '@/i18n/dictionaries/en'
import { getSession } from '@/lib/auth/session'

/**
 * The admin area (spec FR-001, FR-002; research R13). The proxy already guards `/admin` (005 route
 * rules); the layout checks again so nothing here ever renders for anyone but an admin. The 005 site
 * header stays above it with the account menu; this adds the admin navigation.
 *
 * The admin area is English and left-to-right whatever language the storefront is shown in, so its
 * content (and the shared components it uses) gets English text and its own direction.
 */
export default async function AdminLayout({ children }: Readonly<{ children: ReactNode }>) {
  const session = await getSession()
  if (!session) redirect(`/login?returnUrl=${encodeURIComponent('/admin')}`)
  if (session.user.role !== 'Admin') redirect('/not-allowed')

  return (
    <I18nProvider locale="en" dictionary={en}>
      <div dir="ltr" lang="en" className="grid gap-6 md:grid-cols-[12rem_1fr]">
        <aside className="flex flex-col gap-3 md:border-r md:pr-4">
          <h2 className="px-3 text-sm font-semibold tracking-wide text-muted-foreground uppercase">Admin area</h2>
          <AdminNav />
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </I18nProvider>
  )
}
