import { expect, test } from '@playwright/test'

const VIEWPORTS = [
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'laptop-1024', width: 1024, height: 768 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'mobile-390', width: 390, height: 844 },
]

async function enableDemoMode(page: import('@playwright/test').Page) {
  const demoBtn = page.getByRole('button', { name: 'Demo Mode', exact: true })
  if (await demoBtn.isVisible()) {
    await demoBtn.click()
  }
}

test('navigates Overview -> Runs -> Run Monitor in Demo Mode, toggles chart table, and persists theme', async ({
  page,
}) => {
  await page.goto('/overview')
  await enableDemoMode(page)
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible()
  await expect(page.getByText('Pipeline Stage Health')).toBeVisible()

  await page.getByRole('button', { name: 'Table' }).click()
  await expect(page.getByRole('columnheader', { name: 'Throughput (reads/min)' })).toBeVisible()

  await page.getByRole('button', { name: /Switch to dark theme/i }).click()
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page.reload()
  await expect(page.locator('html')).toHaveClass(/dark/)

  await enableDemoMode(page)
  await page.getByRole('link', { name: 'Live Runs', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Live Runs' })).toBeVisible()
  await page.getByRole('link', { name: /Open Monitor/i }).first().click()
  await expect(page.getByRole('heading', { name: /Run Monitor/i })).toBeVisible()
  await expect(page.getByRole('button', { name: /Pause \(API Offline\)/i })).toBeDisabled()
  await page.getByRole('tab', { name: /Manifest & Provenance/i }).click()
  await expect(page.getByText('Run Manifest & Provenance')).toBeVisible()
})

for (const vp of VIEWPORTS) {
  test(`no horizontal overflow on Overview, Run Monitor, & AMR at ${vp.name}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height })
    await page.goto('/overview')
    await enableDemoMode(page)
    const overviewOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    )
    expect(overviewOverflow).toBe(false)

    await page.goto('/runs/demo-run-001')
    await enableDemoMode(page)
    await expect(page.getByRole('heading', { name: /Run Monitor/i })).toBeVisible()
    const monitorOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    )
    expect(monitorOverflow).toBe(false)

    await page.goto('/amr')
    await enableDemoMode(page)
    await expect(page.getByRole('heading', { name: 'AMR Analysis' })).toBeVisible()
    const amrOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    )
    expect(amrOverflow).toBe(false)
  })
}

test('opens AMR Evidence Drawer from /amr and closes with Escape', async ({ page }) => {
  await page.goto('/amr')
  await enableDemoMode(page)
  await page.getByText('blaCTX-M-15').click()
  await expect(page.getByRole('dialog', { name: /AMR Evidence/i })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: /AMR Evidence/i })).toBeHidden()
})

test('verifies /strains Not configured state and /alerts drawer acknowledgement', async ({
  page,
}) => {
  await page.goto('/strains')
  await enableDemoMode(page)
  await expect(page.getByRole('heading', { name: /Not configured \/ Not available/i })).toBeVisible()

  await page.goto('/alerts')
  await enableDemoMode(page)
  await page.getByText('DEMO candidate blaCTX-M-15 sequence alignment').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: /Acknowledge \(Fixture Only\)/i }).click()
  await expect(dialog.getByTestId('evidence-state-candidate').first()).toHaveText('Candidate')
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
})

test('verifies /experiments, /references, and /settings validation', async ({ page }) => {
  await page.goto('/experiments/demo-exp-002')
  await enableDemoMode(page)
  await expect(page.getByText(/Unavailable \/ Not measured:/i)).toBeVisible()

  await page.goto('/references')
  await enableDemoMode(page)
  await expect(page.getByText('CARD AMR Reference Catalog')).toBeVisible()

  await page.goto('/settings')
  await page.getByLabel(/Default Batch Size/i).fill('10')
  await page.getByRole('button', { name: /Validate & Save Local Preferences/i }).click()
  await expect(page.getByText('Minimum 50 reads/batch')).toBeVisible()

  await page.getByLabel(/Default Batch Size/i).fill('500')
  await page.getByRole('button', { name: /Validate & Save Local Preferences/i }).click()
  await expect(page.getByText(/Backend worker & replay defaults are unchanged/i)).toBeVisible()
})

test('live mode never falls back to demo fixtures when backend is unavailable', async ({
  page,
}) => {
  await page.route('**/api/v1/**', (route) => route.abort())
  await page.goto('/overview')
  await expect(page.getByText(/Backend API unreachable/i)).toBeVisible()
  await expect(page.getByText('DEMO-SIM-001')).toHaveCount(0)
})
