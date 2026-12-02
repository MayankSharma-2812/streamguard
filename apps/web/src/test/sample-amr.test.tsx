import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { QueryProvider } from '@/app/query-provider'
import { appRoutes } from '@/app/router'
import { ThemeProvider } from '@/app/theme-provider'
import { useShellStore } from '@/stores/shell-store'

beforeEach(() => {
  useShellStore.setState({ demoMode: true })
})

function renderAt(initialPath: string) {
  const memoryRouter = createMemoryRouter(appRoutes, {
    initialEntries: [initialPath],
  })
  return render(
    <QueryProvider>
      <ThemeProvider>
        <RouterProvider router={memoryRouter} />
      </ThemeProvider>
    </QueryProvider>,
  )
}

describe('Sample Explorer, Taxonomy & AMR UI', () => {
  it('renders Sample Taxonomy with supported non-species ranks and rank filter', async () => {
    const user = userEvent.setup()
    renderAt('/samples/demo-sample-001/taxonomy')

    expect(await screen.findByText('Enterobacteriaceae')).toBeInTheDocument()
    expect(screen.getAllByText('family').length).toBeGreaterThanOrEqual(2)
    expect(screen.getAllByText('genus').length).toBeGreaterThanOrEqual(2)
    expect(screen.getAllByText('unclassified').length).toBeGreaterThanOrEqual(2)

    await user.click(screen.getByRole('button', { name: 'species' }))
    expect(screen.getByText('No taxa match the selected rank filter')).toBeInTheDocument()
  })

  it('opens AMR Evidence Drawer with long read IDs and closes on Escape', async () => {
    const user = userEvent.setup()
    renderAt('/amr')

    const geneCell = await screen.findByText('blaCTX-M-15')
    await user.click(geneCell)

    const dialog = screen.getByRole('dialog', { name: /AMR Evidence · blaCTX-M-15/i })
    expect(dialog).toBeInTheDocument()
    expect(
      screen.getByText(/read_9f8a7c12-4b3e-4d1a-9f22-001a2b3c4d5e_ch124_strand\+/i),
    ).toBeInTheDocument()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows Not configured / Not available instead of empty findings for unconfigured stages', async () => {
    renderAt('/samples/demo-sample-002/amr')
    expect(
      await screen.findByText(/AMR Stage: Not configured \/ Not available/i),
    ).toBeInTheDocument()

    renderAt('/samples/demo-sample-001/variants')
    expect(
      await screen.findByText(/Variants & Strain Phasing: Not configured \/ Not available/i),
    ).toBeInTheDocument()
  })
})
