import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { QueryProvider } from '@/app/query-provider'
import { appRoutes } from '@/app/router'
import { ThemeProvider } from '@/app/theme-provider'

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

describe('StreamGuard Application Shell & Navigation', () => {
  it('renders Overview shell with distinct DEMO DATA and SIMULATED REPLAY badges', () => {
    renderAt('/overview')
    expect(screen.getByRole('heading', { name: 'Overview' })).toBeInTheDocument()
    expect(screen.getAllByTestId('source-mode-demo_data').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByTestId('source-mode-simulated_replay')).toBeInTheDocument()
    expect(screen.getByTestId('connection-status')).toHaveTextContent('API: Disconnected')
  })

  it('preserves URL filter context when navigating from Live Runs to detail and back', async () => {
    const user = userEvent.setup()
    renderAt('/runs')

    await screen.findByText('DEMO-SIM-001')
    await user.click(screen.getByRole('button', { name: 'Simulated Replay' }))
    expect(screen.queryByText('DEMO-FILE-002')).not.toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: /Open Monitor/i }))
    expect(screen.getByRole('heading', { name: /Run Monitor/i })).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: /Back to Live Runs/i }))
    expect(await screen.findByText('DEMO-SIM-001')).toBeInTheDocument()
    expect(screen.queryByText('DEMO-FILE-002')).not.toBeInTheDocument()
  })

  it('switches workspace via Zustand shell store and filters Samples', async () => {
    const user = userEvent.setup()
    renderAt('/samples')

    expect(await screen.findByText('DEMO-WW-01')).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText(/Workspace:/i), 'mock-community-eval')
    expect(await screen.findByText('DEMO-ZYMO-01')).toBeInTheDocument()
  })

  it('renders EvidenceStateBadge on Alerts & Evidence', async () => {
    renderAt('/alerts')
    expect(await screen.findByTestId('evidence-state-candidate')).toHaveTextContent('Candidate')
    expect(screen.getByTestId('evidence-state-observed')).toHaveTextContent('Observed')
  })

  it('renders NotFoundPage for unknown routes', () => {
    renderAt('/nonexistent-route')
    expect(screen.getByRole('heading', { name: 'Page Not Found' })).toBeInTheDocument()
  })

  it('toggles between light and dark themes', async () => {
    const user = userEvent.setup()
    renderAt('/overview')
    expect(document.documentElement.classList.contains('dark')).toBe(false)

    await user.click(screen.getByRole('button', { name: /Switch to dark theme/i }))
    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })
})
