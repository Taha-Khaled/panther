import { ArrowLeft } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { ProductForm } from '@/components/admin/products/product-form'
import { getI18n } from '@/i18n/server'
import { loadAdminPage } from '@/lib/admin/load'
import { getLookups } from '@/lib/api/admin/lookups'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return { title: t.admin.meta.newProduct }
}

/** Creates a product; it starts inactive and the admin lands on its edit page (spec US2). */
export default async function NewProductPage() {
  const [lookups, { t }] = await Promise.all([loadAdminPage('/admin/products/new', getLookups), getI18n()])

  return (
    <section className="flex flex-col gap-6">
      <Link href="/admin/products" className="flex items-center gap-1 self-start text-sm text-muted-foreground hover:underline">
        <ArrowLeft aria-hidden="true" className="size-4 rtl:rotate-180" />
        {t.admin.common.backToProducts}
      </Link>
      <h1 className="text-2xl font-semibold">{t.admin.meta.newProduct}</h1>
      <p className="text-sm text-muted-foreground">{t.admin.products.newIntro}</p>
      <ProductForm categories={lookups.categories} />
    </section>
  )
}
