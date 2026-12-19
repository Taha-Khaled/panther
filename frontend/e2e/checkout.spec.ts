import { type Page, request } from '@playwright/test'
import {
  addToCart,
  adminApi,
  API_ORIGIN,
  cartLink,
  type Credentials,
  expect,
  registerNewCustomer,
  test,
} from './fixtures'

// 006 US3 against the real API (spec AC 5, 6, 7, 11). Every test registers a new customer.
// Stock changes only on Basic Ribbed Top White/S (orders) and Linen Summer Shirt Beige/M (AC 7);
// no other spec checks those variants (tasks.md T030).

async function fillShipping(page: Page, phone = '+201001234567') {
  await page.getByLabel('Phone').fill(phone)
  await page.getByLabel('Governorate').selectOption({ label: 'Cairo' })
  await page.getByLabel('Address').fill('12 Tahrir Street, Downtown')
}

const placeOrder = (page: Page) => page.getByRole('button', { name: 'Place order' })

const summaryValue = (page: Page, term: string) =>
  page.getByRole('region', { name: 'Order summary' }).getByText(term, { exact: true }).locator('xpath=following-sibling::dd[1]')

/** An amount as shown ("EGP 650.00"), as a number. */
async function amountOf(page: Page, term: string): Promise<number> {
  const text = (await summaryValue(page, term).textContent()) ?? ''
  return Number(/[\d,]+\.\d{2}/.exec(text)?.[0].replaceAll(',', ''))
}

/** The customer's order count, asked from Node (not the browser) with their own token. */
async function orderCount(credentials: Credentials): Promise<number> {
  const api = await request.newContext({ baseURL: API_ORIGIN })
  const login = await api.post('/api/auth/login', { data: credentials })
  const { accessToken } = (await login.json()) as { accessToken: string }
  const orders = await api.get('/api/orders', { headers: { Authorization: `Bearer ${accessToken}` } })
  const { totalCount } = (await orders.json()) as { totalCount: number }
  await api.dispose()
  return totalCount
}

test('a visitor checks out as a guest, without logging in, and lands on the order page (guest checkout)', async ({ page }) => {
  await addToCart(page, 'basic-ribbed-top', 'White', 'S')

  await page.goto('/checkout')
  await expect(page).toHaveURL('/checkout')
  await expect(page.getByText('Basic Ribbed Top')).toBeVisible()
  await expect(summaryValue(page, 'Subtotal')).toHaveText(/EGP.300\.00/)
  await expect(summaryValue(page, 'Shipping')).toHaveText('Choose your governorate')
  await page.getByLabel('Full name').fill('E2E Guest')
  await fillShipping(page)
  const fee = await amountOf(page, 'Shipping')
  await expect(summaryValue(page, 'Total')).toContainText((300 + fee).toFixed(2))
  await placeOrder(page).click()

  await expect(page).toHaveURL(/\/order\/[A-Za-z0-9_-]+\?placed=1$/)
  const thanks = page.getByRole('status').filter({ hasText: 'Thank you!' })
  await expect(thanks).toContainText(/Your order ORD-\d+ has been placed\./)
  await expect(thanks).toContainText('Save the link to this page to check on your order later.')
  await expect(page.getByRole('button', { name: 'Cancel order' })).toHaveCount(0)
  await expect(cartLink(page)).toHaveAccessibleName('Cart, 0 items')

  // The link keeps working without a session.
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: /Order ORD-\d+/ })).toBeVisible()
})

test('a customer checks out Basic Ribbed Top White/S ×2: confirmation after ORD-0008, subtotal + fee, empty cart (AC 6)', async ({ page }) => {
  await registerNewCustomer(page)
  await addToCart(page, 'basic-ribbed-top', 'White', 'S', 2)
  await page.goto('/checkout')
  await expect(page.getByText('Payment: cash on delivery. You pay when your order arrives.')).toBeVisible()
  await expect(page.getByLabel('Full name')).toHaveValue('E2E Shopper')
  await fillShipping(page)
  const total = (600 + (await amountOf(page, 'Shipping'))).toFixed(2)
  await expect(summaryValue(page, 'Total')).toContainText(total)
  await placeOrder(page).click()

  await expect(page).toHaveURL(/\/account\/orders\/\d+\?placed=1$/)
  const thanks = page.getByRole('status').filter({ hasText: 'Thank you!' })
  await expect(thanks).toContainText(/Your order ORD-\d+ has been placed\./)
  const orderNumber = Number(/ORD-(\d+)/.exec((await thanks.textContent()) ?? '')?.[1])
  expect(orderNumber).toBeGreaterThan(8)
  await expect(thanks).toContainText(total)
  await expect(summaryValue(page, 'Total')).toContainText(total)
  await expect(page.getByRole('region', { name: 'Items' })).toContainText('Basic Ribbed Top')
  await expect(page.getByRole('region', { name: 'Items' })).toContainText('White / S')
  await expect(cartLink(page)).toHaveAccessibleName('Cart, 0 items')

  await page.goto('/cart')
  await expect(page.getByText("There's nothing in your cart yet.")).toBeVisible()
})

test('a line that became unavailable before checkout is listed and no order is created (AC 7)', async ({ page }) => {
  const credentials = await registerNewCustomer(page)
  await addToCart(page, 'linen-summer-shirt', 'Beige', 'M')
  await page.goto('/checkout')
  await fillShipping(page)

  // "Changed directly in the e2e database": through the admin API from Node, not the browser.
  const admin = await adminApi()
  const beigeM = await admin.findVariant('Linen Summer Shirt', 'Beige', 'M')
  await admin.setVariantStock(beigeM.productId, beigeM.variantId, 0)
  await admin.dispose()

  await placeOrder(page).click()
  // Next.js's route announcer is also an alert; pick ours by its text.
  const changed = page.getByRole('alert').filter({ hasText: 'Your order was not placed' })
  await expect(changed).toContainText('Your order was not placed: some items in your cart changed.')
  await expect(changed).toContainText('Linen Summer Shirt (Beige / M) — out of stock')
  await expect(changed.getByRole('link', { name: 'Review your cart' })).toHaveAttribute('href', '/cart')
  await expect(page).toHaveURL('/checkout')
  await expect(page.getByLabel('Governorate').locator('option:checked')).toHaveText('Cairo')
  await expect(cartLink(page)).toHaveAccessibleName('Cart, 1 item')
  expect(await orderCount(credentials)).toBe(0)
})

test('a customer with an empty cart opening /checkout is sent to /cart with a message (AC 11)', async ({ page }) => {
  await registerNewCustomer(page)
  await page.goto('/checkout')
  await expect(page).toHaveURL('/cart?notice=empty')
  await expect(page.getByRole('status').filter({ hasText: 'Your cart is empty.' })).toBeVisible()
})

test('invalid shipping details are shown on their fields and nothing is sent (US3-6)', async ({ page }) => {
  const credentials = await registerNewCustomer(page)
  await addToCart(page, 'basic-ribbed-top', 'White', 'S')
  await page.goto('/checkout')
  await page.getByLabel('Phone').fill('0100abc')
  await page.getByLabel('Address').fill('12 Tahrir Street, Downtown')
  await placeOrder(page).click()

  await expect(page.getByLabel('Phone')).toHaveAccessibleDescription('Phone must contain digits 0-9 only, with an optional leading +.')
  await expect(page.getByLabel('Governorate')).toHaveAccessibleDescription('Choose your governorate.')
  await expect(page).toHaveURL('/checkout')
  expect(await orderCount(credentials)).toBe(0)
})
