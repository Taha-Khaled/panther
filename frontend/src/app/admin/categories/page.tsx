import type { Metadata } from 'next'
import { CategoryForm } from '@/components/admin/categories/category-form'
import { CategoryTree } from '@/components/admin/categories/category-tree'
import { getI18n } from '@/i18n/server'
import { loadAdminPage } from '@/lib/admin/load'
import { getLookups } from '@/lib/api/admin/lookups'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return { title: t.admin.meta.categories }
}

/** The category tree with create, rename and delete (spec US4). */
export default async function CategoriesPage() {
  const [{ categories }, { t }] = await Promise.all([loadAdminPage('/admin/categories', getLookups), getI18n()])

  return (
    <section className="flex flex-col gap-8">
      <h1 className="text-2xl font-semibold">{t.admin.categories.title}</h1>
      <CategoryTree categories={categories} />
      <section aria-labelledby="new-category" className="flex flex-col gap-4">
        <h2 id="new-category" className="text-lg font-semibold">
          {t.admin.categories.newCategory}
        </h2>
        <CategoryForm categories={categories} />
      </section>
    </section>
  )
}
