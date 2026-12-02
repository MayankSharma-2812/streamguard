import { render, screen, within } from '@testing-library/react'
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

describe('Strain Analysis & Alerts/Evidence UI', () => {
  it('renders honest Not configured state on Strain Analysis without fabricated proportions', () => {
    renderAt('/strains')
    expect(
      screen.getByRole('heading', { name: /Strain & Variant Pipeline: Not configured \/ Not available/i }),
    ).toBeInTheDocument()
    expect(screen.queryByText(/outbreak confirmed/i)).not.toBeInTheDocument()
  })

  it('filters alerts, opens evidence drawer, and acknowledges without changing evidence state', async () => {
    const user = userEvent.setup()
    renderAt('/alerts')

    expect(await screen.findByText('DEMO candidate blaCTX-M-15 sequence alignment')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'candidate' }))
    expect(screen.queryByText('DEMO observed Enterobacteriaceae taxon signal')).not.toBeInTheDocument()

    // Open drawer
    await user.click(screen.getByText('DEMO candidate blaCTX-M-15 sequence alignment'))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('1. Direct Observation')).toBeInTheDocument()
    expect(within(dialog).getByText('4. Missing or Contradictory Evidence')).toBeInTheDocument()
    expect(within(dialog).getAllByTestId('evidence-state-candidate')[0]).toHaveTextContent('Candidate')

    // Acknowledge fixture-only -> evidence state stays Candidate
    await user.click(within(dialog).getByRole('button', { name: /Acknowledge \(Fixture Only\)/i }))
    expect(within(dialog).getByRole('button', { name: /Acknowledged \(Fixture\)/i })).toBeDisabled()
    expect(within(dialog).getAllByTestId('evidence-state-candidate')[0]).toHaveTextContent('Candidate')

    // Close drawer with Escape
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows empty state when alert filters match nothing', async () => {
    const user = userEvent.setup()
    renderAt('/alerts')
    await screen.findByText('DEMO candidate blaCTX-M-15 sequence alignment')

    await user.click(screen.getByRole('button', { name: 'supported' }))
    expect(screen.getByText('No alerts match the current filters')).toBeInTheDocument()
  })
})
