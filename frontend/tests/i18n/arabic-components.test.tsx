import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { LoginForm } from '@/components/auth/login-form'
import { RegisterForm } from '@/components/auth/register-form'
import { CartSummary } from '@/components/cart/cart-summary'
import { ProductCard } from '@/components/catalog/product-card'
import { ChangedItems } from '@/components/checkout/changed-items'
import { CheckoutForm } from '@/components/checkout/checkout-form'
import { FilterDrawer } from '@/components/catalog/filter-drawer'
import { AccountMenu } from '@/components/layout/account-menu'
import { SiteFooter } from '@/components/layout/site-footer'
import { SiteHeader } from '@/components/layout/site-header'
import { OrderDetails } from '@/components/orders/order-details'
import { OrderList } from '@/components/orders/order-list'
import { AddToCart } from '@/components/product/add-to-cart'
import { loginAction } from '@/lib/auth/actions'
import { parseProductQuery } from '@/lib/catalog/product-query'
import { clearGuestCart } from '@/lib/cart/guest-cart-store'
import { filterOptions, productSummaries } from '../fixtures/catalog'
import { governorates } from '../fixtures/governorates'
import { confirmedOrder, pendingOrder, summaryOf } from '../fixtures/orders'
import { renderWithI18n } from '../helpers/i18n'

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}))
vi.mock('@/lib/auth/actions', () => ({ loginAction: vi.fn(), registerAction: vi.fn(), logoutAction: vi.fn() }))
vi.mock('@/lib/orders/actions', () => ({ placeOrderAction: vi.fn(), cancelOrderAction: vi.fn() }))
vi.mock('@/lib/cart/actions', () => ({ addToCartAction: vi.fn() }))

beforeEach(() => {
  localStorage.clear()
  clearGuestCart()
})

describe('the storefront in Arabic', () => {
  it('renders the header right to left with Arabic labels', () => {
    renderWithI18n(
      <SiteHeader accountMenu={<AccountMenu user={null} />} cart={{ mode: 'customer', count: 3 }} />,
      'ar',
    )
    expect(document.documentElement).toHaveAttribute('dir', 'rtl')
    expect(screen.getByRole('link', { name: 'Panther' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('searchbox', { name: 'دور على المنتجات' })).toHaveAttribute('placeholder', 'بتدور على إيه؟')
    expect(screen.getByRole('button', { name: 'دور' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'English' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'شغل الوضع الغامق' })).toBeInTheDocument()
    const account = screen.getByRole('navigation', { name: 'حسابي' })
    expect(within(account).getByRole('link', { name: 'سجل دخول' })).toHaveAttribute('href', '/login')
    expect(within(account).getByRole('link', { name: 'اعمل حساب' })).toHaveAttribute('href', '/register')
    expect(screen.getByRole('link', { name: 'السلة، 3 قطع' })).toHaveAttribute('href', '/cart')
  })

  it.each([
    [0, 'السلة، فاضية'],
    [1, 'السلة، قطعة واحدة'],
    [2, 'السلة، قطعتين'],
    [11, 'السلة، 11 قطعة'],
  ])('names the cart with %i units as %s', (count, name) => {
    renderWithI18n(<SiteHeader cart={{ mode: 'customer', count }} />, 'ar')
    expect(screen.getByRole('link', { name })).toBeInTheDocument()
  })

  it("shows a logged-in customer's name and log out in Arabic", () => {
    renderWithI18n(<AccountMenu user={{ fullName: 'أحمد علي', role: 'Customer' }} />, 'ar')
    expect(screen.getByRole('link', { name: 'أحمد علي' })).toHaveAttribute('href', '/account')
    expect(screen.getByRole('button', { name: 'سجل خروج' })).toBeInTheDocument()
  })

  it('shows the footer in Arabic', () => {
    renderWithI18n(<SiteFooter />, 'ar')
    expect(screen.getByText('لبس رجالي. كل الأسعار بالجنيه المصري، والدفع كاش عند الاستلام.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'كل المنتجات' })).toHaveAttribute('href', '/products')
    expect(screen.getByRole('link', { name: 'Facebook (بيفتح في تاب جديدة)' })).toBeInTheDocument()
  })

  it('shows a product card with its discount: sale price, original price and percent off', () => {
    const product = { ...productSummaries[0], price: 300, compareAtPrice: 400, inStock: false }
    renderWithI18n(<ProductCard product={product} />, 'ar')
    expect(screen.getByText('سعر الخصم').parentElement).toHaveTextContent(/^سعر الخصم \u200f300\.00 ج\.م\.\u200f$/)
    expect(screen.getByText('السعر قبل الخصم').closest('s')).toHaveTextContent(/400\.00 ج\.م\./)
    expect(screen.getByText('-25%')).toHaveAttribute('dir', 'ltr')
    expect(screen.getByText('الكمية خلصت')).toHaveClass('start-2')
    expect(screen.getByRole('list', { name: 'الألوان: Black، White، Navy' })).toBeInTheDocument()
  })

  it('validates the login form with Arabic messages', async () => {
    renderWithI18n(<LoginForm />, 'ar')
    const phone = screen.getByLabelText('رقم الموبايل')
    expect(phone).toHaveAttribute('dir', 'ltr')
    await userEvent.click(screen.getByRole('button', { name: 'سجل دخول' }))
    expect(await screen.findByText('اكتب رقم الموبايل.')).toBeInTheDocument()
    expect(screen.getByText('اكتب الباسورد.')).toBeInTheDocument()
    expect(phone).toHaveAccessibleDescription('اكتب رقم الموبايل.')
    await userEvent.type(phone, '01x')
    await userEvent.click(screen.getByRole('button', { name: 'سجل دخول' }))
    expect(await screen.findByText('رقم الموبايل لازم يكون أرقام من 0 لـ 9 بس، وممكن يبدأ بـ +.')).toBeInTheDocument()
    expect(loginAction).not.toHaveBeenCalled()
  })

  it('validates the registration form with Arabic messages', async () => {
    renderWithI18n(<RegisterForm />, 'ar')
    expect(screen.getByText('8 حروف على الأقل، وفيها حرف ورقم.')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('الاسم بالكامل'), 'A')
    await userEvent.type(screen.getByLabelText('الباسورد'), 'abcdefgh')
    await userEvent.click(screen.getByRole('button', { name: 'اعمل الحساب' }))
    expect(await screen.findByText('الاسم لازم يكون حرفين على الأقل.')).toBeInTheDocument()
    expect(screen.getByText('الباسورد لازم يكون فيه رقم واحد على الأقل.')).toBeInTheDocument()
    expect(screen.getByLabelText('الإيميل (اختياري)')).toHaveAttribute('dir', 'ltr')
  })

  it('validates the checkout form with Arabic messages and explains cash on delivery', async () => {
    renderWithI18n(<CheckoutForm defaultName="" governorates={governorates} />, 'ar')
    expect(screen.getByRole('form', { name: 'بيانات الشحن' })).toBeInTheDocument()
    expect(screen.getByText('الدفع: كاش عند الاستلام. هتدفع كاش لما الأوردر يوصلك.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'أكد الطلب' }))
    expect(await screen.findByText('اكتب اسمك بالكامل.')).toBeInTheDocument()
    expect(screen.getByText('اختار محافظتك.')).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'الإسكندرية' })).toBeInTheDocument()
    expect(screen.getByText('اكتب العنوان.')).toBeInTheDocument()
  })

  it('shows the cart summary in Arabic, amounts aligned to the inline end', () => {
    renderWithI18n(<CartSummary cart={{ subtotal: 600, shipping: { fee: 50, total: 650, canCheckout: true } }} />, 'ar')
    expect(screen.getByRole('region', { name: 'ملخص الطلب' })).toBeInTheDocument()
    const subtotal = screen.getByText('المجموع').nextSibling as HTMLElement
    expect(subtotal).toHaveTextContent('600.00 ج.م.')
    expect(subtotal).toHaveClass('text-end')
    expect(screen.getByText('الشحن').nextSibling).toHaveTextContent('50.00 ج.م.')
    expect(screen.getByText('الإجمالي').nextSibling).toHaveTextContent('650.00 ج.م.')
  })

  it('says shipping comes at checkout for a guest cart', () => {
    renderWithI18n(<CartSummary cart={{ subtotal: 600, shipping: null }} />, 'ar')
    expect(screen.getByText('مصاريف الشحن هتتحسب لما تكمل الطلب.')).toBeInTheDocument()
  })

  it('lists orders with Arabic statuses, dates and item counts', () => {
    renderWithI18n(<OrderList orders={[summaryOf(pendingOrder), summaryOf(confirmedOrder)]} page={2} totalPages={3} />, 'ar')
    const rows = within(screen.getByRole('list', { name: 'الطلبات' })).getAllByRole('listitem')
    expect(rows[0]).toHaveTextContent('مستني التأكيد')
    expect(rows[0]).toHaveTextContent('قطعة واحدة')
    expect(rows[0]).toHaveTextContent('30 نوفمبر 2026')
    expect(rows[1]).toHaveTextContent('اتأكد')
    const nav = screen.getByRole('navigation', { name: 'الصفحات' })
    expect(nav).toHaveTextContent('صفحة 2 من 3')
    expect(within(nav).getByRole('link', { name: 'اللي قبله' })).toBeInTheDocument()
    expect(within(nav).getByRole('link', { name: 'اللي بعده' })).toBeInTheDocument()
  })

  it('shows an order with its number isolated from the Arabic text', () => {
    renderWithI18n(<OrderDetails order={pendingOrder} />, 'ar')
    const heading = screen.getByRole('heading', { level: 1 })
    expect(heading).toHaveTextContent(`طلب ${pendingOrder.orderNumber}`)
    expect(within(heading).getByText(pendingOrder.orderNumber).tagName).toBe('BDI')
    expect(screen.getByText('كاش عند الاستلام')).toBeInTheDocument()
    expect(screen.getByText(pendingOrder.shippingPhone)).toHaveAttribute('dir', 'ltr')
    expect(screen.getByRole('button', { name: 'إلغاء الأوردر' })).toBeInTheDocument()
  })

  it('explains changed items at checkout in Arabic', () => {
    renderWithI18n(
      <ChangedItems
        items={[
          { name: 'Tee', colorName: 'Black', sizeName: 'M', status: 'quantityReduced', maxQuantity: 2 },
          { name: 'Shirt', colorName: null, sizeName: null, status: 'unavailable', maxQuantity: 0 },
          { name: 'Pants', colorName: null, sizeName: null, status: 'outOfStock', maxQuantity: 0 },
        ]}
      />,
      'ar',
    )
    expect(screen.getByText('طلبك ماتأكدش: فيه منتجات اتغيرت في سلتك.')).toBeInTheDocument()
    expect(screen.getByText(/Tee \(Black \/ M\) — المتاح 2 بس/)).toBeInTheDocument()
    expect(screen.getByText(/Shirt — مبقاش متاح/)).toBeInTheDocument()
    expect(screen.getByText(/Pants — خلص/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'راجع سلتك' })).toHaveAttribute('href', '/cart')
  })

  it('adds to the guest cart with Arabic messages', async () => {
    renderWithI18n(<AddToCart mode="guest" slug="tee" variant={{ id: 1, maxQuantity: 2 }} quantity={2} />, 'ar')
    const add = screen.getByRole('button', { name: 'ضيف للسلة' })
    await userEvent.click(add)
    expect(screen.getByRole('status')).toHaveTextContent('اتضاف للسلة.')
    await userEvent.click(add)
    expect(screen.getByRole('status')).toHaveTextContent('إنت واخد أقصى كمية من المنتج ده خلاص (2).')
  })

  it('opens the filters from the inline start, with Arabic labels', async () => {
    const query = parseProductQuery({ color: 'Black' })
    renderWithI18n(<FilterDrawer query={query} options={filterOptions()} />, 'ar')
    await userEvent.click(screen.getAllByRole('button', { name: 'الفلاتر (1)' })[0])
    const dialog = await screen.findByRole('dialog', { name: 'الفلاتر' })
    expect(dialog).toHaveAttribute('data-side', 'start')
    expect(within(dialog).getByRole('button', { name: 'اقفل' })).toBeInTheDocument()
    expect(within(dialog).getByText('الألوان')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'طبق السعر' })).toBeInTheDocument()
  })
})
