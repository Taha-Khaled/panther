import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { CategoryForm } from '@/components/admin/categories/category-form'
import { CategoryTree } from '@/components/admin/categories/category-tree'
import { BestSellers } from '@/components/admin/dashboard/best-sellers'
import { LowStockList } from '@/components/admin/dashboard/low-stock-list'
import { StatsCards } from '@/components/admin/dashboard/stats-cards'
import { DateRangeForm } from '@/components/admin/date-range-form'
import { ImageGrid } from '@/components/admin/images/image-grid'
import { AdminOrderDetails } from '@/components/admin/orders/admin-order-details'
import { OrderFilters } from '@/components/admin/orders/order-filters'
import { OrderTable } from '@/components/admin/orders/order-table'
import { AdminPagination } from '@/components/admin/pagination'
import { ProductFilters } from '@/components/admin/products/product-filters'
import { ProductForm } from '@/components/admin/products/product-form'
import { ProductTable } from '@/components/admin/products/product-table'
import { missingText, StatusPanel } from '@/components/admin/products/status-panel'
import { VariantsTable } from '@/components/admin/variants/variants-table'
import { adminAr } from '@/i18n/dictionaries/admin-ar'
import { ar } from '@/i18n/dictionaries/ar'
import { formatMoney } from '@/lib/format/money'
import { parseAdminOrderQuery } from '@/lib/admin/orders/list-query'
import { parseAdminProductQuery } from '@/lib/admin/products/list-query'
import { adminOrder, adminProduct, CATEGORY_TREE, COLORS, dashboardStats, SIZES } from '../fixtures/admin'
import { renderWithI18n } from '../helpers/i18n'

// The admin area in Egyptian Arabic: everything the store writes is translated; what the admin typed
// (product, category and color names) stays as it is.

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }), usePathname: () => '/admin' }))
vi.mock('@/lib/admin/categories/actions', () => ({ createCategoryAction: vi.fn(), renameCategoryAction: vi.fn(), deleteCategoryAction: vi.fn() }))
vi.mock('@/lib/admin/products/actions', () => ({ createProductAction: vi.fn(), updateProductAction: vi.fn(), setProductStatusAction: vi.fn() }))
vi.mock('@/lib/admin/orders/actions', () => ({ changeOrderStatusAction: vi.fn() }))
vi.mock('@/lib/admin/variants/actions', () => ({ addVariantAction: vi.fn(), updateStockAction: vi.fn(), deleteVariantAction: vi.fn() }))
vi.mock('@/lib/admin/images/actions', () => ({ updateImageAction: vi.fn(), deleteImageAction: vi.fn() }))

const status = ar.orders.status

describe('dashboard in Arabic', () => {
  it('shows the figures with Arabic labels, money and plural forms', () => {
    renderWithI18n(<StatsCards stats={dashboardStats()} />, 'ar')
    expect(screen.getByRole('region', { name: 'الأرقام' })).toBeInTheDocument()
    expect(screen.getByText('الإيرادات').nextSibling?.textContent).toBe(formatMoney(5200, 'ar'))
    const links = within(screen.getByRole('list', { name: 'الطلبات حسب الحالة' })).getAllByRole('link')
    expect(links.map((link) => link.getAttribute('aria-label'))).toEqual([
      `${status.Pending}: طلبين`,
      `${status.Confirmed}: طلب واحد`,
      `${status.Shipped}: طلب واحد`,
      `${status.Delivered}: 3 طلبات`,
      `${status.Cancelled}: طلب واحد`,
    ])
  })

  it('lists best sellers and low stock in Arabic, names as typed', () => {
    renderWithI18n(
      <>
        <BestSellers items={dashboardStats().bestSellers} />
        <BestSellers items={[]} />
        <LowStockList items={dashboardStats().lowStockVariants} />
        <LowStockList items={[]} />
      </>,
      'ar',
    )
    expect(screen.getAllByRole('region', { name: 'الأكتر مبيعا' })[0]).toHaveTextContent('Classic Cotton T-Shirtاتباع 4')
    expect(screen.getByText('مفيش مبيعات في الفترة دي.')).toBeInTheDocument()
    expect(screen.getAllByRole('region', { name: 'مخزون قليل' })[0]).toHaveTextContent(/فاضل \d+/)
    expect(screen.getByText('مفيش حاجة مخزونها قليل.')).toBeInTheDocument()
  })

  it('checks the date range with Arabic messages', async () => {
    renderWithI18n(<DateRangeForm action="/admin" from="2026-12-10" to="2026-12-01" />, 'ar')
    await userEvent.click(screen.getByRole('button', { name: 'اعرض' }))
    expect(screen.getByText('تاريخ البداية لازم يكون قبل تاريخ النهاية أو نفس اليوم.')).toBeInTheDocument()
    expect(screen.getByLabelText('من')).toHaveAttribute('aria-invalid', 'true')
  })
})

describe('products in Arabic', () => {
  it('filters with Arabic labels and choices', () => {
    renderWithI18n(<ProductFilters query={parseAdminProductQuery({})} categories={CATEGORY_TREE} />, 'ar')
    const form = screen.getByRole('form', { name: 'فلترة المنتجات' })
    expect(within(form).getByLabelText('بحث')).toHaveAttribute('placeholder', 'الاسم أو الرابط أو الكود (SKU)')
    expect(within(within(form).getByLabelText('الحالة')).getAllByRole('option').map((o) => o.textContent)).toEqual(['الكل', 'شغال', 'متوقف'])
    expect(within(form).getByRole('option', { name: 'السعر: من الأرخص للأغلى' })).toBeInTheDocument()
    expect(within(form).getByRole('option', { name: 'T-Shirts' })).toBeInTheDocument()
    expect(within(form).getByRole('button', { name: 'طبق' })).toBeInTheDocument()
  })

  it('lists products with Arabic column names and badges', () => {
    const item = { ...adminProduct(), category: { id: 4, name: 'T-Shirts' }, variantCount: 2, totalStock: 11, mainImageUrl: null, hasLowStock: true }
    renderWithI18n(<ProductTable products={[item]} />, 'ar')
    const table = screen.getByRole('table', { name: 'المنتجات' })
    expect(within(table).getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      'الصورة',
      'الاسم',
      'القسم',
      'السعر',
      'الحالة',
      'الأنواع',
      'المخزون',
    ])
    expect(within(table).getByText('شغال')).toBeInTheDocument()
    expect(within(table).getByText('المخزون قليل')).toBeInTheDocument()
    expect(within(table).getByRole('link', { name: 'Classic Cotton T-Shirt' })).toBeInTheDocument()
  })

  it('checks the product form with Arabic messages', async () => {
    renderWithI18n(<ProductForm categories={CATEGORY_TREE} />, 'ar')
    expect(screen.getByText('سيبه فاضي وهيتعمل من الاسم.')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('الاسم'), 'Warm Hoodie')
    expect(screen.getByText('سيبه فاضي وهيبقى: warm-hoodie')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'ضيف المنتج' }))
    expect(await screen.findByText('اكتب السعر.')).toBeInTheDocument()
    expect(screen.getByText('اختار قسم.')).toBeInTheDocument()
  })

  it('explains the status in Arabic', () => {
    renderWithI18n(<StatusPanel productId={1} productName="Hoodie" isActive={false} />, 'ar')
    expect(screen.getByRole('region', { name: 'الحالة' })).toHaveTextContent('المنتج ده مستخبي من المتجر.')
    expect(screen.getByRole('button', { name: 'شغل' })).toBeInTheDocument()
    expect(missingText({ variants: true, images: true }, adminAr.status)).toBe('لسه مفيهوش أنواع ومفيهوش صور.')
    expect(missingText({ variants: false, images: true }, adminAr.status)).toBe('لسه مفيهوش صور.')
    expect(missingText({ variants: false, images: false }, adminAr.status)).toBeUndefined()
  })

  it('shows variants and images in Arabic, colors as typed', () => {
    const product = adminProduct()
    renderWithI18n(
      <>
        <VariantsTable productId={1} variants={product.variants} colors={COLORS} sizes={SIZES} />
        <ImageGrid
          productId={1}
          images={[{ id: 21, src: 'http://api.test/a.jpg', alt: 'A', displayOrder: 1, isMain: true, colorId: null, colorName: null }]}
          colors={[{ id: 1, name: 'Black' }]}
        />
      </>,
      'ar',
    )
    const table = screen.getByRole('table', { name: 'الأنواع' })
    expect(within(table).getAllByRole('columnheader').map((header) => header.textContent)).toEqual(['اللون', 'المقاس', 'الكود (SKU)', 'المخزون', 'الإجراءات'])
    expect(screen.getByRole('spinbutton', { name: 'مخزون Black / M' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'امسح Black / M (MTS-001-BLK-M)' })).toBeInTheDocument()
    expect(screen.getByRole('form', { name: 'ضيف نوع' })).toBeInTheDocument()
    const card = screen.getByRole('listitem', { name: 'من غير لون صورة 1' })
    expect(within(card).getByText('الرئيسية')).toHaveClass('start-2')
  })
})

describe('categories in Arabic', () => {
  it('shows the tree and the form in Arabic, names as typed', () => {
    renderWithI18n(
      <>
        <CategoryTree categories={CATEGORY_TREE} />
        <CategoryTree categories={[]} />
        <CategoryForm categories={CATEGORY_TREE} />
      </>,
      'ar',
    )
    expect(screen.getByRole('list', { name: 'الأقسام الفرعية لـ Men' })).toHaveClass('ms-6')
    expect(screen.getByRole('button', { name: 'غير اسم Men' })).toBeInTheDocument()
    expect(screen.getByText('مفيش أقسام لسه. اعمل واحد تحت.')).toBeInTheDocument()
    expect(screen.getByRole('form', { name: 'قسم جديد' })).toBeInTheDocument()
    expect(screen.getByText('الرابط بيتعمل من الاسم.')).toBeInTheDocument()
  })
})

describe('orders in Arabic', () => {
  it('filters and lists orders in Arabic, with Arabic statuses, dates and money', () => {
    const order = adminOrder()
    renderWithI18n(
      <>
        <OrderFilters query={parseAdminOrderQuery({}).query} />
        <OrderTable
          orders={[{ id: 8, orderNumber: 'ORD-0008', status: 'Shipped', createdAt: order.createdAt, customerName: 'Demo', customerEmail: null, customerPhone: '0100', itemCount: 2, total: 750 }]}
        />
      </>,
      'ar',
    )
    expect(within(screen.getByRole('form', { name: 'فلترة الطلبات' })).getByRole('option', { name: 'أي حالة' })).toBeInTheDocument()
    const table = screen.getByRole('table', { name: 'الطلبات' })
    expect(within(table).getByText(status.Shipped)).toBeInTheDocument()
    expect(table.textContent).toContain(formatMoney(750, 'ar'))
  })

  it('shows one order with Arabic headings and status actions', () => {
    renderWithI18n(<AdminOrderDetails order={adminOrder()} />, 'ar')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('طلب ORD-0008')
    expect(screen.getByRole('region', { name: 'الإجراءات' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'أكد' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'الغي' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'العميل' })).toBeInTheDocument()
  })

  it('pages with Arabic text and arrows that follow the reading direction', () => {
    renderWithI18n(<AdminPagination page={2} totalPages={3} hrefFor={(page) => `/admin/orders?page=${page}`} />, 'ar')
    const nav = screen.getByRole('navigation', { name: 'الصفحات' })
    expect(nav).toHaveTextContent('صفحة 2 من 3')
    expect(within(nav).getByRole('link', { name: 'اللي قبله' })).toHaveAttribute('href', '/admin/orders?page=1')
    expect(within(nav).getByRole('link', { name: 'اللي بعده' })).toHaveAttribute('href', '/admin/orders?page=3')
    for (const icon of nav.querySelectorAll('svg')) expect(icon.getAttribute('class')).toContain('rtl:rotate-180')
  })
})
