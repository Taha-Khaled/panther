import type { AdminProductListItem } from '@/lib/api/admin/types'
import { getConfig } from '@/lib/config'
import { imageSrc } from '@/lib/images'
import { ProductRows } from './product-rows'

/**
 * The admin product list: inactive products included (spec FR-011). The image addresses use the
 * server's images base URL; the rows get their text in the admin's language.
 */
export function ProductTable({ products }: Readonly<{ products: AdminProductListItem[] }>) {
  const { imagesBaseUrl } = getConfig()
  return <ProductRows products={products.map((product) => ({ ...product, imageSrc: imageSrc(product.mainImageUrl, imagesBaseUrl) }))} />
}
