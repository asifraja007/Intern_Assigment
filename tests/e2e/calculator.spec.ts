import { expect, test, type Page } from '@playwright/test'

async function waitForPersistenceReady(page: Page) {
  await expect.poll(() => page.evaluate(() => Boolean(window.localStorage.getItem('tokentrim-workloads-v1')))).toBe(true)
}

test('anonymous visitor calculates multiple workloads and persists an edit', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: /Spend less on AI/i })).toBeVisible()
  await expect(page.getByRole('heading', { name: /A cost plan you can explain/i })).toBeVisible()
  await waitForPersistenceReady(page)

  const workloadName = page.getByLabel('Workload name')
  await workloadName.fill('E2E support workload')
  await page.getByRole('button', { name: /Add another workload/i }).click()
  await expect(page.getByRole('group', { name: 'Workload 2' })).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('Workload name').first()).toHaveValue('E2E support workload')
})

test('AI intake failure leaves manual calculation available', async ({ page }) => {
  await page.route('**/api/intake', async (route) => route.fulfill({
    status: 503,
    contentType: 'application/json',
    body: JSON.stringify({ error: 'AI intake is unavailable in this deployment. You can use the manual calculator.' }),
  }))
  await page.goto('/')
  await waitForPersistenceReady(page)
  await page.getByPlaceholder(/We run 40k support conversations/i).fill('We run 40000 support chats each month with 1200 input and 200 output tokens.')
  const createDraft = page.getByRole('button', { name: 'Create draft' })
  await expect(createDraft).toBeEnabled()
  await createDraft.click()
  await expect(page.getByText(/AI intake is unavailable/i)).toBeVisible()
  await expect(page.getByRole('heading', { name: /A cost plan you can explain/i })).toBeVisible()
})
