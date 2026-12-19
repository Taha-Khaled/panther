'use client'

import Image from 'next/image'
import Link from 'next/link'
import { StackedCell, StackedRow, StackedTable } from '@/components/admin/stacked-table'
import { Price } from '@/components/catalog/price'
import { Badge } from '@/components/ui/badge'
import { useT } from '@/i18n/client'
import type { AdminProductListItem } from '@/lib/api/admin/types'
import { imageAlt, isPlaceholder } from '@/lib/images'

/** A list item with its main image's absolute address (or the placeholder). */
export interface ProductRowItem extends AdminProductListItem {
  imageSrc: string
}

function ProductRow({ product }: Readonly<{ product: ProductRowItem }>) {
  const t = useT()
  const common = t.admin.common
  const src = product.imageSrc
  return (
    <StackedRow>
      <StackedCell label={t.admin.products.image}>
        <div className="relative size-12 shrink-0 overflow-hidden rounded-md bg-muted">
          <Image src={src} alt={imageAlt(product.name)} fill sizes="48px" unoptimized={isPlaceholder(src)} className="object-cover" />
        </div>
      </StackedCell>
      <StackedCell label={common.name}>
        <Link href={`/admin/products/${product.id}`} className="font-medium hover:underline">
          {product.name}
        </Link>
      </StackedCell>
      <StackedCell label={common.category}>{product.category.name}</StackedCell>
      <StackedCell label={common.price}>
        <Price price={product.price} compareAtPrice={product.compareAtPrice} className="font-normal tabular-nums" />
      </StackedCell>
      <StackedCell label={common.status}>
        <span className="flex flex-wrap gap-1">
          <Badge variant={product.isActive ? 'default' : 'outline'}>{product.isActive ? common.active : common.inactive}</Badge>
          {product.isFeatured && <Badge variant="secondary">{common.featured}</Badge>}
        </span>
      </StackedCell>
      <StackedCell label={t.admin.products.variants}>
        <span className="tabular-nums">{product.variantCount}</span>
      </StackedCell>
      <StackedCell label={common.stock}>
        <span className="flex flex-wrap items-center gap-1">
          <span className="tabular-nums">{product.totalStock}</span>
          {product.hasLowStock && <Badge variant="destructive">{common.lowStock}</Badge>}
        </span>
      </StackedCell>
    </StackedRow>
  )
}

/** The rows of the admin product list, in the admin's language. */
export function ProductRows({ products }: Readonly<{ products: ProductRowItem[] }>) {
  const t = useT()
  const common = t.admin.common
  const imageColumn = t.admin.products.image
  const columns = [imageColumn, common.name, common.category, common.price, common.status, t.admin.products.variants, common.stock]
  return (
    <StackedTable label={t.admin.products.title} columns={columns} hiddenHeaders={[imageColumn]}>
      {products.map((product) => (
        <ProductRow key={product.id} product={product} />
      ))}
    </StackedTable>
  )
}
