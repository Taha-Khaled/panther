import { ArrowRight } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { unstable_rethrow } from 'next/navigation'
import { ProductCard } from '@/components/catalog/product-card'
import { ProductGrid } from '@/components/catalog/product-grid'
import { ProductSlider } from '@/components/catalog/product-slider'
import { Button } from '@/components/ui/button'
import { getI18n } from '@/i18n/server'
import { getCategoriesOrEmpty, getProducts } from '@/lib/api/catalog'
import type { ProductSummary } from '@/lib/api/types'
import { categoryHref, PAGE_SIZE } from '@/lib/catalog/product-query'
import { STORE_LOGO, STORE_NAME } from '@/lib/site'

/** Products in the "New arrivals" slider. */
const NEW_ARRIVALS = 12

/** The newest products, or none when they cannot be loaded: the slider is extra, the page must render. */
async function newArrivals(): Promise<ProductSummary[]> {
  try {
    return (await getProducts({ sort: 'newest', pageSize: NEW_ARRIVALS })).items
  } catch (error) {
    unstable_rethrow(error)
    return []
  }
}

export default async function HomePage() {
  const [featured, newest, categories, { t, format }] = await Promise.all([
    getProducts({ featured: true, pageSize: PAGE_SIZE }),
    newArrivals(),
    getCategoriesOrEmpty(),
    getI18n(),
  ])
  // The store sells one collection (Men): shop by its subcategories.
  const subcategories = categories.flatMap((parent) => parent.children)

  return (
    <div className="flex flex-col gap-12">
      <section className="flex flex-col-reverse items-start gap-8 rounded-xl bg-muted px-6 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-10 sm:py-14">
        <div className="flex flex-col items-start gap-4">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{format(t.home.heroTitle, { store: STORE_NAME })}</h1>
          <div className="flex max-w-prose flex-col gap-1 text-muted-foreground">
            <p>{t.home.heroBody}</p>
            <p>{t.home.heroSteps}</p>
          </div>
          <Button asChild size="lg">
            <Link href="/products">
              {t.home.shopCollection}
              <ArrowRight aria-hidden="true" className="rtl:rotate-180" />
            </Link>
          </Button>
        </div>
        <Image
          src={STORE_LOGO.src}
          width={STORE_LOGO.width}
          height={STORE_LOGO.height}
          alt=""
          priority
          className="h-auto w-48 sm:w-80 dark:invert"
        />
      </section>

      {newest.length > 0 && (
        <ProductSlider title={t.home.newArrivals}>
          {newest.map((product) => (
            <li key={product.id}>
              <ProductCard product={product} />
            </li>
          ))}
        </ProductSlider>
      )}

      {subcategories.length > 0 && (
        <section aria-labelledby="shop-by-category" className="flex flex-col gap-4">
          <h2 id="shop-by-category" className="text-xl font-semibold">
            {t.home.shopByCategory}
          </h2>
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {subcategories.map((category) => (
              <li key={category.slug}>
                <Link
                  href={categoryHref(category.slug)}
                  className="flex items-center justify-between rounded-lg border px-5 py-6 text-lg font-medium transition-colors hover:bg-muted"
                >
                  {category.name}
                  <ArrowRight aria-hidden="true" className="size-5 rtl:rotate-180" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="featured-products" className="flex flex-col gap-4">
        <h2 id="featured-products" className="text-xl font-semibold">
          {t.home.featured}
        </h2>
        <ProductGrid products={featured.items} />
      </section>
    </div>
  )
}
