import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryProvider } from '@/app/query-provider'
import { appRoutes } from '@/app/router'
import { ThemeProvider } from '@/app/theme-provider'
import { useRunEventsStream } from '@/lib/use-run-events'
import { useShellStore } from '@/stores/shell-store'

function renderAt(initialPath: string) {
  const memoryRouter = createMemoryRouter(appRoutes, {
    initialEntries: [initialPath],
  })
  const testClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  })
  return render(
    <QueryClientProvider client={testClient}>
      <ThemeProvider>
        <RouterProvider router={memoryRouter} />
      </ThemeProvider>
    </QueryClientProvider>,
  )
}

function SseHarness({ runId }: { runId: string }) {
  const { connectionState, recentEvents, sequenceGapDetected } = useRunEventsStream(runId)
  return (
    <div>
      <div data-testid="sse-state">{connectionState}</div>
      <div data-testid="sse-gap">{String(sequenceGapDetected)}</div>
      <div data-testid="sse-count">{recentEvents.length}</div>
    </div>
  )
}

describe('Live API Integration & Error Isolation', () => {
  beforeEach(() => {
    useShellStore.setState({ demoMode: false })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('renders live API runs & alerts without DEMO DATA banner', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/api/v1/health')) {
        return new Response(JSON.stringify({ status: 'ok' }), { status: 200 })
      }
      if (url.includes('/api/v1/runs')) {
        return new Response(
          JSON.stringify([
            {
              id: 'run-live-1',
              sample_id: 'sample-live-1',
              run_code: 'LIVE-RUN-001',
              source_mode: 'simulated_replay',
              input_format: 'fastq',
              status: 'running',
              started_at: '2026-12-02T10:00:00Z',
              ended_at: null,
              replay_speed_factor: 1,
              pipeline_profile_id: 'ont-screening-v1',
              source_metadata_json: {},
            },
          ]),
          { status: 200 },
        )
      }
      if (url.includes('/api/v1/alerts')) {
        return new Response(JSON.stringify([]), { status: 200 })
      }
      if (url.includes('/api/v1/references/tools')) {
        return new Response(
          JSON.stringify([
            {
              name: 'fastq-replay-adapter',
              kind: 'tool',
              version: '0.1.0',
              status: 'available',
              detail: 'Built-in bounded FASTQ/gzip parser',
            },
          ]),
          { status: 200 },
        )
      }
      return new Response(JSON.stringify([]), { status: 200 })
    })
    vi.stubGlobal('fetch', fetchMock)

    renderAt('/overview')
    expect(await screen.findByText('LIVE-RUN-001')).toBeInTheDocument()
    expect(screen.queryByText(/DEMO DATA —/)).not.toBeInTheDocument()
  })

  it('displays connection/error state on backend failure and never falls back to fixtures', async () => {
    const fetchMock = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          error: {
            code: 'SERVICE_UNAVAILABLE',
            message: 'Database offline',
            correlation_id: 'corr-12345',
          },
        }),
        { status: 503 },
      )
    })
    vi.stubGlobal('fetch', fetchMock)

    renderAt('/runs')
    expect(await screen.findByText(/Database offline/)).toBeInTheDocument()
    expect(screen.getByText(/corr-12345/)).toBeInTheDocument()
    expect(screen.queryByText('DEMO-SIM-001')).not.toBeInTheDocument()
  })

  it('allows explicit Demo Mode toggle in header without mixing responses', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify([]), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    const user = userEvent.setup()
    renderAt('/runs')
    expect(await screen.findByText('No runs match the selected filters')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Demo Mode' }))
    expect(await screen.findByText('DEMO-SIM-001')).toBeInTheDocument()
    expect(screen.getByText(/Explicit demo mode active/)).toBeInTheDocument()
  })

  it('deduplicates SSE events and detects sequence gaps', async () => {
    const listeners: Record<string, ((e: MessageEvent<string>) => void)[]> = {}
    class MockEventSource {
      onopen: (() => void) | null = null
      onerror: (() => void) | null = null
      onmessage: ((e: MessageEvent<string>) => void) | null = null
      constructor(_url: string) {
        setTimeout(() => this.onopen?.(), 0)
      }
      addEventListener(type: string, cb: (e: MessageEvent<string>) => void) {
        listeners[type] = [...(listeners[type] ?? []), cb]
      }
      close() {}
    }
    vi.stubGlobal('EventSource', MockEventSource)

    render(
      <QueryProvider>
        <SseHarness runId="run-sse-1" />
      </QueryProvider>,
    )

    await waitFor(() => expect(screen.getByTestId('sse-state')).toHaveTextContent('connected'))

    const emit = (type: string, eventId: string, seq: number) => {
      const msg = new MessageEvent(type, {
        data: JSON.stringify({
          event_id: eventId,
          event_type: type,
          occurred_at: '2026-12-02T10:00:00Z',
          run_id: 'run-sse-1',
          sequence: seq,
          source_mode: 'simulated_replay',
          payload: {},
          schema_version: '1.0',
        }),
      })
      for (const cb of listeners[type] ?? []) cb(msg)
    }

    emit('batch.ready', 'ev-1', 1)
    emit('batch.ready', 'ev-1', 1) // duplicate ID should be ignored
    emit('alert.created', 'ev-2', 3) // sequence gap 1 -> 3

    await waitFor(() => {
      expect(screen.getByTestId('sse-count')).toHaveTextContent('2')
      expect(screen.getByTestId('sse-gap')).toHaveTextContent('true')
    })
  })
})
