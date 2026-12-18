import { http } from 'msw'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import RootLayout, { generateMetadata } from '@/app/layout'
import { writeSession } from '@/lib/auth/cookies'
import { adminUser, authResponse, customerUser } from '../fixtures/auth'
import { cartItem, RIBBED_TOP_WHITE_S } from '../fixtures/cart'
import { createCookieJar } from '../helpers/cookie-jar'
import { apiError, callCount } from '../msw/handlers'
import { server } from '../msw/server'
import { setServerCart } from '../msw/shopping'

vi.mock('next/font/google', () => ({
  Geist: () => ({ variable: 'font-geist-test' }),
  Cairo: () => ({ variable: 'font-cairo-test' }),
}))
let jar = createCookieJar()
let requestHeaders = new Headers()
vi.mock('next/headers', () => ({ cookies: async () => jar, headers: async () => requestHeaders }))
vi.mock('@/lib/auth/actions', () => ({ logoutAction: vi.fn() }))
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  useRouter: () => ({ refresh: vi.fn() }),
}))

beforeEach(() => {
  jar = createCookieJar()
  requestHeaders = new Headers()
})

async function renderLayout() {
  const element = await RootLayout({ children: <p>Page body</p> })
  return renderToStaticMarkup(element)
}

describe('root layout', () => {
  it('renders an English, left-to-right document with header, main content and footer', async () => {
    const html = await renderLayout()
    expect(html).toMatch(/^<html lang="en" dir="ltr" class="[^"]*font-geist-test/)
    expect(html).toMatch(/<header[\s\S]*<main[^>]*><p>Page body<\/p><\/main>[\s\S]*<footer/)
  })

  it('loads the Men collection into the header menu and its subcategories into the footer', async () => {
    const html = await renderLayout()
    expect(html).toContain('>Categories<')
    expect(html).toContain('href="/products?category=men-t-shirts"')
    expect(html).not.toContain('category=women')
    expect(html).not.toContain('category=shoes')
    expect(html).toMatch(/<footer[\s\S]*href="\/products\?category=men-pants"/)
  })

  it('still renders, with an empty menu, when the categories cannot be loaded', async () => {
    server.use(http.get('http://api.test/api/categories', () => apiError(500, 'internalError', 'Unexpected error.')))
    const html = await renderLayout()
    expect(html).toContain('<p>Page body</p>')
    expect(html).not.toContain('>Categories<')
    expect(html).not.toContain('category=')
  })

  it('shows log in and register to a visitor', async () => {
    const html = await renderLayout()
    expect(html).toContain('href="/login"')
    expect(html).not.toContain('Log out')
  })

  it("shows the logged-in user's name and log out, without any token in the page", async () => {
    const auth = authResponse(customerUser)
    writeSession(jar, auth)
    const html = await renderLayout()
    expect(html).toContain('Demo Customer')
    expect(html).toContain('Log out')
    expect(html).not.toContain(auth.accessToken)
    expect(html).not.toContain(auth.refreshToken)
  })

  it("shows a visitor the guest cart link (count filled in by the browser's guest cart)", async () => {
    const html = await renderLayout()
    expect(html).toContain('href="/cart"')
    expect(html).toContain('aria-label="Cart, 0 items"')
  })

  it("shows a customer the units in the server cart: one line ×2 → 2 (FR-007, FR-009)", async () => {
    writeSession(jar, authResponse(customerUser))
    setServerCart([cartItem(RIBBED_TOP_WHITE_S, 2)])
    const html = await renderLayout()
    expect(html).toContain('href="/cart"')
    expect(html).toContain('aria-label="Cart, 2 items"')
  })

  it("still renders, with the cart link but no number, when the customer's cart cannot be read", async () => {
    writeSession(jar, authResponse(customerUser))
    server.use(http.get('http://api.test/api/cart', () => apiError(500, 'internalError', 'Unexpected error.')))
    const html = await renderLayout()
    expect(html).toContain('<p>Page body</p>')
    expect(html).toContain('aria-label="Cart"')
  })

  it('reads no server cart for a visitor', async () => {
    await renderLayout()
    expect(callCount('GET /api/cart')).toBe(0)
  })

  it('shows an admin no cart and reads none (FR-003)', async () => {
    writeSession(jar, authResponse(adminUser))
    const html = await renderLayout()
    expect(html).not.toContain('href="/cart"')
    expect(callCount('GET /api/cart')).toBe(0)
  })

  it('follows the OS preference before paint when the visitor has not chosen a theme', async () => {
    const html = await renderLayout()
    expect(html).toMatch(/^<html [^>]*class="(?![^"]*\bdark\b)[^"]*"/)
    expect(html).toMatch(/<head>.*<script>[^<]*prefers-color-scheme: dark[^<]*<\/script>.*<\/head><body/)
    expect(html).toContain('aria-label="Switch to dark mode"')
  })

  it('renders the dark theme on the server from the cookie, with no flash and no script', async () => {
    jar = createCookieJar({ theme: 'dark' })
    const html = await renderLayout()
    expect(html).toMatch(/^<html [^>]*class="[^"]*\bdark\b/)
    expect(html).not.toContain('prefers-color-scheme')
    expect(html).toContain('aria-label="Switch to light mode"')
  })

  it.each(['light', 'unknown'])('renders the light theme for the cookie %o', async (value) => {
    jar = createCookieJar({ theme: value })
    const html = await renderLayout()
    expect(html).not.toMatch(/^<html [^>]*class="[^"]*\bdark\b/)
    expect(html).toContain('aria-label="Switch to dark mode"')
    expect(html.includes('prefers-color-scheme')).toBe(value === 'unknown')
  })

  it('renders an Arabic, right-to-left document in the Arabic font when the visitor chose Arabic', async () => {
    jar = createCookieJar({ locale: 'ar' })
    const html = await renderLayout()
    expect(html).toMatch(/^<html lang="ar" dir="rtl" class="[^"]*font-cairo-test/)
    expect(html).not.toContain('font-geist-test')
    expect(html).toContain('>الفئات<')
    expect(html).toContain('>تسجيل الدخول<')
    expect(html).toContain('aria-label="السلة، فارغة"')
    expect(html).toContain('aria-label="التبديل إلى الوضع الداكن"')
    expect(html).toContain('<span lang="en">English</span>')
    expect(html).toContain('جميع الأسعار بالجنيه المصري')
  })

  it("follows the browser's Accept-Language without a stored choice", async () => {
    requestHeaders = new Headers({ 'accept-language': 'ar-EG,ar;q=0.9,en;q=0.8' })
    expect(await renderLayout()).toMatch(/^<html lang="ar" dir="rtl"/)
    requestHeaders = new Headers({ 'accept-language': 'en-US,en;q=0.9' })
    expect(await renderLayout()).toMatch(/^<html lang="en" dir="ltr"/)
  })

  it('keeps the stored English choice for an Arabic browser', async () => {
    jar = createCookieJar({ locale: 'en' })
    requestHeaders = new Headers({ 'accept-language': 'ar' })
    const html = await renderLayout()
    expect(html).toMatch(/^<html lang="en" dir="ltr"/)
    expect(html).toContain('<span lang="ar">العربية</span>')
  })

  it('describes the store in the visitor language', async () => {
    expect((await generateMetadata()).description).toBe(
      "Panther men's clothing, delivered across Egypt. Prices in EGP, cash on delivery.",
    )
    jar = createCookieJar({ locale: 'ar' })
    expect((await generateMetadata()).description).toContain('بانثر')
  })

  it('titles pages as "<page> | Panther"', async () => {
    expect((await generateMetadata()).title).toEqual({ default: 'Panther', template: '%s | Panther' })
  })
})
