import type { Metadata } from 'next'
import { ShippingFees } from '@/components/admin/shipping/shipping-fees'
import { getI18n } from '@/i18n/server'
import { loadAdminPage } from '@/lib/admin/load'
import { getAdminGovernorates } from '@/lib/api/admin/governorates'

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.adminShipping.title }
}

/** The shipping fee of each governorate, edited and saved one row at a time. */
export default async function ShippingPage() {
  const [governorates, { t }] = await Promise.all([loadAdminPage('/admin/shipping', getAdminGovernorates), getI18n()])

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">{t.adminShipping.title}</h1>
        <p className="text-sm text-muted-foreground">{t.adminShipping.intro}</p>
      </div>
      <ShippingFees governorates={governorates} />
    </section>
  )
}
