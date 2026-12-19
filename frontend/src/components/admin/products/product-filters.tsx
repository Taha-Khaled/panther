'use client'

import Link from 'next/link'
import { NativeSelect } from '@/components/admin/native-select'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useT } from '@/i18n/client'
import { ADMIN_PRODUCT_SORTS, type AdminProductListQuery } from '@/lib/admin/products/list-query'
import type { Lookups } from '@/lib/api/admin/types'
import { ChildCategoryOptions } from './child-category-options'

type Flag = 'active' | 'featured' | 'lowStock'
type CommonText = ReturnType<typeof useT>['admin']['common']

/** Each yes/no filter with its label and its two choices, as keys of `t.admin.common`. */
const FLAGS: readonly { name: Flag; label: keyof CommonText; yes: keyof CommonText; no: keyof CommonText }[] = [
  { name: 'active', label: 'status', yes: 'active', no: 'inactive' },
  { name: 'featured', label: 'featured', yes: 'featured', no: 'notFeatured' },
  { name: 'lowStock', label: 'stock', yes: 'lowStock', no: 'noLowStock' },
]

const flagValue = (value: boolean | undefined) => (value === undefined ? '' : String(value))

interface ProductFiltersProps {
  query: AdminProductListQuery
  categories: Lookups['categories']
}

/**
 * The product list's filters as a plain GET form (research R11): submitting starts again at page 1;
 * values the server cannot read fall back to their defaults one by one.
 */
export function ProductFilters({ query, categories }: Readonly<ProductFiltersProps>) {
  const t = useT()
  const text = t.admin.products
  const common = t.admin.common
  return (
    <form action="/admin/products" method="get" aria-label={text.filters} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div className="flex flex-col gap-1.5 lg:col-span-2">
        <Label htmlFor="filter-search">{common.search}</Label>
        <Input id="filter-search" name="search" type="search" maxLength={100} defaultValue={query.search} placeholder={text.searchPlaceholder} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="filter-category">{common.category}</Label>
        <NativeSelect id="filter-category" name="categoryId" defaultValue={query.categoryId?.toString() ?? ''}>
          <option value="">{text.allCategories}</option>
          <ChildCategoryOptions categories={categories} />
        </NativeSelect>
      </div>
      {FLAGS.map((flag) => (
        <div key={flag.name} className="flex flex-col gap-1.5">
          <Label htmlFor={`filter-${flag.name}`}>{common[flag.label]}</Label>
          <NativeSelect id={`filter-${flag.name}`} name={flag.name} defaultValue={flagValue(query[flag.name])}>
            <option value="">{common.any}</option>
            <option value="true">{common[flag.yes]}</option>
            <option value="false">{common[flag.no]}</option>
          </NativeSelect>
        </div>
      ))}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="filter-sort">{text.sortBy}</Label>
        <NativeSelect id="filter-sort" name="sort" defaultValue={query.sort}>
          {ADMIN_PRODUCT_SORTS.map((sort) => (
            <option key={sort} value={sort}>
              {text.sort[sort]}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-1">
        <Button type="submit">{common.apply}</Button>
        <Button asChild variant="ghost">
          <Link href="/admin/products">{common.clear}</Link>
        </Button>
      </div>
    </form>
  )
}
