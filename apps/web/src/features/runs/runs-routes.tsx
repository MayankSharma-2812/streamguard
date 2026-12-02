import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { SourceModeBadge, StatusBadge } from '@/components/data-display/status-badges'
import { EmptyState, ErrorState, LoadingState } from '@/components/feedback/state-views'
import { PageContainer } from '@/components/layout/page-container'
import { Button } from '@/components/ui/button'
import { fetchDemoRuns } from '@/lib/fixtures'

export function RunsListPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const modeFilter = searchParams.get('mode') ?? 'all'
  const { search } = useLocation()

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['demo-runs'],
    queryFn: fetchDemoRuns,
  })

  const filtered = (data ?? []).filter((r) => modeFilter === 'all' || r.sourceMode === modeFilter)

  return (
    <PageContainer
      title="Live Runs"
      description="Monitor sequencing runs and simulated FASTQ replays (DEMO DATA fixtures)."
      breadcrumbs={[{ label: 'StreamGuard', to: '/overview' }, { label: 'Live Runs' }]}
      actions={
        <Link
          to="/runs/new"
          className="inline-flex h-9 items-center rounded-lg bg-primary px-3.5 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          + New Run
        </Link>
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground">Source mode filter:</span>
        {(['all', 'simulated_replay', 'demo_data'] as const).map((m) => (
          <Button
            key={m}
            size="sm"
            variant={modeFilter === m ? 'primary' : 'secondary'}
            onClick={() => setSearchParams(m === 'all' ? {} : { mode: m })}
          >
            {m === 'all' ? 'All' : m === 'simulated_replay' ? 'Simulated Replay' : 'Demo Data'}
          </Button>
        ))}
      </div>

      {isLoading && <LoadingState label="Loading demo runs..." />}
      {isError && (
        <ErrorState message={(error as Error).message} onRetry={() => void refetch()} />
      )}
      {!isLoading && !isError && filtered.length === 0 && (
        <EmptyState
          title="No runs match the selected filter"
          description="Clear the source mode filter to view available demo run fixtures."
          action={
            <Button size="sm" onClick={() => setSearchParams({})}>
              Reset Filter
            </Button>
          }
        />
      )}
      {!isLoading && !isError && filtered.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-muted-foreground">
                <th className="px-4 py-2.5 font-semibold">Run Code</th>
                <th className="px-4 py-2.5 font-semibold">Sample</th>
                <th className="px-4 py-2.5 font-semibold">Source Mode</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
                <th className="px-4 py-2.5 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((run) => (
                <tr key={run.id} className="border-b border-border last:border-none">
                  <td className="px-4 py-2.5 font-mono text-xs">{run.runCode}</td>
                  <td className="px-4 py-2.5 font-mono text-xs">{run.sampleCode}</td>
                  <td className="px-4 py-2.5">
                    <SourceModeBadge mode={run.sourceMode} />
                  </td>
                  <td className="px-4 py-2.5">
                    <StatusBadge status={run.status} />
                  </td>
                  <td className="px-4 py-2.5">
                    <Link
                      to={`/runs/${run.id}`}
                      state={{ returnSearch: search }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      <span>Open Monitor</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </PageContainer>
  )
}

export function NewRunPage() {
  return (
    <PageContainer
      title="New Run"
      description="Configure a file import or simulated FASTQ replay (Prompt 03 / Backend required to execute)."
      breadcrumbs={[
        { label: 'StreamGuard', to: '/overview' },
        { label: 'Live Runs', to: '/runs' },
        { label: 'New Run' },
      ]}
    >
      <div className="rounded-xl border border-border bg-surface p-5">
        <p className="text-sm text-muted-foreground">
          Run submission requires the FastAPI ingestion endpoint (`POST /api/v1/runs`). A simulated replay will always be labeled <code className="font-mono text-xs">SIMULATED REPLAY</code>.
        </p>
        <div className="mt-4 flex gap-2">
          <Button variant="primary" disabled title="Requires backend API (Prompt 07+)">
            Start Replay (API Disconnected)
          </Button>
          <Link
            to="/runs"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3.5 text-sm font-medium text-foreground hover:bg-surface-muted"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Live Runs</span>
          </Link>
        </div>
      </div>
    </PageContainer>
  )
}

export function RunDetailPage() {
  const { runId } = useParams()
  const location = useLocation()
  const returnSearch = (location.state as { returnSearch?: string } | null)?.returnSearch ?? ''

  return (
    <PageContainer
      title={`Run Monitor · ${runId}`}
      description="Run detail shell (DEMO DATA fixture). Live batch metrics and SSE timeline arrive in Prompt 03."
      breadcrumbs={[
        { label: 'StreamGuard', to: '/overview' },
        { label: 'Live Runs', to: `/runs${returnSearch}` },
        { label: runId ?? 'Run' },
      ]}
      actions={<SourceModeBadge mode="simulated_replay" />}
    >
      <div className="rounded-xl border border-border bg-surface p-5">
        <Link
          to={`/runs${returnSearch}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Live Runs (preserves filter)</span>
        </Link>
      </div>
    </PageContainer>
  )
}
