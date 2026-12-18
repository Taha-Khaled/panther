import type { Page } from '@playwright/test'
import { expect, loginAs, test, uniquePhone } from './fixtures'

// US3 against the real API (spec AC7–AC8). Registrations use unique phone numbers, so the e2e
// database can be reused between runs.

const GENERIC_LOGIN_ERROR = 'Phone number or password is incorrect.'

async function registerAs(page: Page, fullName: string, phone: string, email = '') {
  await page.goto('/register')
  await page.getByLabel('Full name').fill(fullName)
  await page.getByLabel('Phone').fill(phone)
  await page.getByLabel('Email (optional)').fill(email)
  await page.getByLabel('Password').fill('Passw0rd-e2e')
  await page.getByRole('button', { name: 'Create account' }).click()
}

const accountNav = (page: Page) => page.getByRole('navigation', { name: 'Account' })

test('registering without an email logs the customer in; the same phone again is refused on the phone field (AC7)', async ({ page }) => {
  const phone = uniquePhone()

  await registerAs(page, 'E2E Shopper', phone)
  await expect(page).toHaveURL('/')
  await expect(accountNav(page).getByRole('link', { name: 'E2E Shopper' })).toBeVisible()

  await accountNav(page).getByRole('button', { name: 'Log out' }).click()
  await expect(accountNav(page).getByRole('link', { name: 'Log in' })).toBeVisible()

  await registerAs(page, 'E2E Shopper Again', phone)
  const phoneField = page.getByLabel('Phone')
  await expect(phoneField).toHaveAccessibleDescription('An account with this phone number already exists.')
  await expect(phoneField).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByLabel('Full name')).toHaveValue('E2E Shopper Again')
  await expect(page).toHaveURL('/register')
})

test('an email already in use is refused on the email field (AC7)', async ({ page }) => {
  const email = `e2e-${Date.now()}@example.com`
  await registerAs(page, 'E2E Shopper', uniquePhone(), email)
  await expect(page).toHaveURL('/')
  await accountNav(page).getByRole('button', { name: 'Log out' }).click()
  await expect(accountNav(page).getByRole('link', { name: 'Log in' })).toBeVisible()

  await registerAs(page, 'E2E Shopper Again', uniquePhone(), email.toUpperCase())
  const emailField = page.getByLabel('Email (optional)')
  await expect(emailField).toHaveAccessibleDescription('An account with this email already exists.')
  await expect(emailField).toHaveAttribute('aria-invalid', 'true')
  await expect(page).toHaveURL('/register')
})

test('the demo customer logs in and sees their name in the header (AC8)', async ({ page }) => {
  await loginAs(page, 'customer')
  await expect(page).toHaveURL('/')
  await expect(accountNav(page).getByRole('link', { name: 'Demo Customer' })).toBeVisible()

  await accountNav(page).getByRole('link', { name: 'Demo Customer' }).click()
  await expect(page).toHaveURL('/account')
  await expect(page.getByText('01000000002')).toBeVisible()
  await expect(page.getByText('customer@store.local')).toBeVisible()
})

test('a wrong password and an unknown phone number get the same generic error (AC8)', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Phone').fill('01000000002')
  await page.getByLabel('Password').fill('definitely-wrong-1')
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page.locator('form').getByRole('alert')).toHaveText(GENERIC_LOGIN_ERROR)

  await page.getByLabel('Phone').fill(uniquePhone())
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page.locator('form').getByRole('alert')).toHaveText(GENERIC_LOGIN_ERROR)
  await expect(page).toHaveURL('/login')
})

test('the register form checks fields in the browser first', async ({ page }) => {
  await page.goto('/register')
  await page.getByLabel('Phone').fill('20a')
  await page.getByLabel('Password').fill('abcdefgh')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByLabel('Phone')).toHaveAccessibleDescription('Phone must contain digits 0-9 only, with an optional leading +.')
  await expect(page.getByLabel('Password')).toHaveAccessibleDescription('Password must contain at least one digit.')
})
