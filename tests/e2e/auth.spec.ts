import { expect, test } from '@playwright/test'

test('login form displays server errors and offers the guest calculator', async ({ page }) => {
  await page.route('**/api/auth/login', (route) => route.fulfill({
    status: 401,
    contentType: 'application/json',
    body: JSON.stringify({ error: 'Email or password is incorrect.' }),
  }))

  await page.goto('/login')
  await expect(page.getByRole('heading', { name: 'Sign in to continue' })).toBeVisible()
  await page.getByLabel('Email address').fill('visitor@example.test')
  await page.getByLabel('Password', { exact: true }).fill('incorrect-password')
  await page.getByRole('button', { name: 'Log in', exact: true }).click()
  await expect(page.locator('form').getByRole('alert')).toHaveText('Email or password is incorrect.')
  await page.getByRole('link', { name: /Continue as Guest/i }).click()
  await expect(page.getByRole('heading', { name: /A cost plan you can explain/i })).toBeVisible()
})
