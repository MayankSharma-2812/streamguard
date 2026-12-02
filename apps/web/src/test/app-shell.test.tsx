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

function renderAt(initialPath = '/overview') {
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

describe('StreamGuard Overview & Run Monitor', () => {
  it('renders Overview operational summary and toggles chart to accessible Table view', async () => {
    const user = userEvent.setup()
    renderAt('/overview')

    expect(await screen.findByText('Pipeline Stage Health')).toBeInTheDocument()
    expect(screen.getByText('Recent Activity')).toBeInTheDocument()
    expect(screen.getByText('Alert Preview (State ≠ Severity)')).toBeInTheDocument()

    // Toggle ECharts view to accessible tabular fallback
    await user.click(screen.getByRole('button', { name: 'Table' }))
    expect(screen.getByRole('columnheader', { name: 'Throughput (reads/min)' })).toBeInTheDocument()
  })

  it('supports search, filtering, pagination, and empty state on Live Runs', async () => {
    const user = userEvent.setup()
    renderAt('/runs')

    expect(await screen.findByText('DEMO-SIM-001')).toBeInTheDocument()
    expect(screen.getByText(/Page 1 of 2/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByText(/Page 2 of 2/i)).toBeInTheDocument()

    await user.type(screen.getByRole('searchbox', { name: 'Search runs' }), 'NONEXISTENT')
    expect(screen.getByText('No runs match the selected filters')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Reset Filters' }))
    expect(await screen.findByText('DEMO-SIM-001')).toBeInTheDocument()
  })

  it('opens Run Monitor with disabled pause/stop controls and switches to Manifest tab', async () => {
    const user = userEvent.setup()
    renderAt('/runs/demo-run-001')

    expect(await screen.findByRole('heading', { name: /Run Monitor · DEMO-SIM-001/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Pause \(API Offline\)/i })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Stop \(API Offline\)/i })).toBeDisabled()
    expect(screen.getByText(/Simulated Replay Active \(DEMO\)/i)).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /Manifest & Provenance/i }))
    expect(screen.getByText('Run Manifest & Provenance')).toBeInTheDocument()
  })

  it('switches workspace via Zustand shell store and filters Samples', async () => {
    const user = userEvent.setup()
    renderAt('/samples')

    expect(await screen.findByText('DEMO-WW-01')).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText(/Workspace:/i), 'mock-community-eval')
    expect(await screen.findByText('DEMO-ZYMO-01')).toBeInTheDocument()
  })

  it('renders NotFoundPage for unknown routes', () => {
    renderAt('/nonexistent-route')
    expect(screen.getByRole('heading', { name: 'Page Not Found' })).toBeInTheDocument()
  })
})
