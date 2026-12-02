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

describe('Experiments, References & Settings UI', () => {
  it('renders Experiment detail with ground truth vs Unavailable / Not measured', async () => {
    renderAt('/experiments/demo-exp-001')
    expect(await screen.findByText('Precision (DEMO)')).toBeInTheDocument()
    expect(screen.getByText('0.92')).toBeInTheDocument()

    renderAt('/experiments/demo-exp-002')
    expect(await screen.findByText(/Unavailable \/ Not measured:/i)).toBeInTheDocument()
  })

  it('renders References & Tools with availability and no-auto-download notice', async () => {
    renderAt('/references')
    expect(await screen.findByText('minimap2')).toBeInTheDocument()
    expect(screen.getByText('CARD AMR Reference Catalog')).toBeInTheDocument()
    expect(screen.getByText(/never downloaded automatically/i)).toBeInTheDocument()
  })

  it('validates Settings form and notes backend API is disconnected', async () => {
    const user = userEvent.setup()
    renderAt('/settings')

    const batchInput = screen.getByLabelText(/Default Batch Size/i)
    await user.clear(batchInput)
    await user.type(batchInput, '10')
    await user.click(screen.getByRole('button', { name: /Validate & Save Local Preferences/i }))
    expect(screen.getByText('Minimum 50 reads/batch')).toBeInTheDocument()

    await user.clear(batchInput)
    await user.type(batchInput, '500')
    await user.click(screen.getByRole('button', { name: /Validate & Save Local Preferences/i }))
    expect(
      screen.getByText(/Backend worker & replay defaults are unchanged/i),
    ).toBeInTheDocument()
  })
})
