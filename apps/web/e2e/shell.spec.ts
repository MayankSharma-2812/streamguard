import { expect, test } from '@playwright/test'

const VIEWPORTS = [
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'laptop-1024', width: 1024, height: 768 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'mobile-390', width: 390, height: 844 },
]

test('navigates routes, persists theme across reload, and handles mobile drawer', async ({ page }) => {
  await page.goto('/overview')
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible()

  // Toggle dark theme and verify persistence after reload
  await page.getByRole('button', { name: /Switch to dark theme/i }).click()
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page.reload()
  await expect(page.locator('html')).toHaveClass(/dark/)

  // Navigate via keyboard/link to Live Runs -> Detail -> Back
  await page.getByRole('link', { name: 'Live Runs', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Live Runs' })).toBeVisible()
  await page.getByRole('link', { name: /Open Monitor/i }).first().click()
  await expect(page.getByRole('heading', { name: /Run Monitor/i })).toBeVisible()

  // 404 route check
  await page.goto('/unknown-page')
  await expect(page.getByRole('heading', { name: 'Page Not Found' })).toBeVisible()
})

for (const vp of VIEWPORTS) {
  test(`no horizontal overflow at ${vp.name}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height })
    await page.goto('/overview')
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    )
    expect(overflow).toBe(false)

    if (vp.width < 1024) {
      await page.getByRole('button', { name: 'Open navigation menu' }).click()
      await expect(page.getByRole('dialog', { name: 'Navigation menu' })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog', { name: 'Navigation menu' })).toBeHidden()
    }
  })
}
