import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { appRoutes } from '@/app/router'
import { ThemeProvider } from '@/app/theme-provider'

function renderAt(initialPath = '/overview') {
  const memoryRouter = createMemoryRouter(appRoutes, {
    initialEntries: [initialPath],
  })
  return render(
    <ThemeProvider>
      <RouterProvider router={memoryRouter} />
    </ThemeProvider>,
  )
}

describe('StreamGuard UI Foundation', () => {
  it('renders Overview shell with distinct DEMO DATA and SIMULATED REPLAY badges', () => {
    renderAt('/overview')
    expect(screen.getByRole('heading', { name: 'Overview' })).toBeInTheDocument()
    expect(screen.getAllByTestId('source-mode-demo_data').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByTestId('source-mode-simulated_replay')).toBeInTheDocument()
    const newRunBtn = screen.getByRole('button', { name: /\+ New Run/i })
    expect(newRunBtn).toBeDisabled()
  })

  it('navigates across placeholder route shells via primary navigation', async () => {
    const user = userEvent.setup()
    renderAt('/overview')

    await user.click(screen.getByRole('link', { name: 'AMR Analysis' }))
    expect(screen.getByRole('heading', { name: 'AMR Analysis' })).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Strain Analysis' }))
    expect(screen.getByRole('heading', { name: 'Strain Analysis' })).toBeInTheDocument()
  })

  it('toggles between light and dark themes', async () => {
    const user = userEvent.setup()
    renderAt('/overview')
    expect(document.documentElement.classList.contains('dark')).toBe(false)

    await user.click(screen.getByRole('button', { name: /Switch to dark theme/i }))
    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })
})
