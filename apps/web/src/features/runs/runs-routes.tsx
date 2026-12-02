import { useQuery } from '@tanstack/react-query'
import type { ColumnDef } from '@tanstack/react-table'
import { ArrowLeft, ArrowRight, Pause, Search, Square } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ThroughputChartCard } from '@/components/charts/throughput-chart-card'
import { DataTable } from '@/components/data-display/data-table'
import { SourceModeBadge, StatusBadge } from '@/components/data-display/status-badges'
import { EmptyState, ErrorState, LoadingState } from '@/components/feedback/state-views'
import { PageContainer } from '@/components/layout/page-container'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { ApiClientError } from '@/lib/api-client'
import {
  fetchDemoRunDetail,
  fetchDemoRuns,
  type DemoBatch,
  type DemoRunDetail,
} from '@/lib/fixtures'
import { type RunView, mapApiBatch, mapApiRun } from '@/lib/mappers'
import {
  useRunBatchesQuery,
  useRunManifestQuery,
  useRunQcQuery,
  useRunQuery,
  useRunsQuery,
} from '@/lib/queries'
import { useRunEventsStream } from '@/lib/use-run-events'
import { cn } from '@/lib/utils'
import { useShellStore } from '@/stores/shell-store'

function formatDuration(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function RunsListPage() {
  const demoMode = useShellStore((s) => s.demoMode)
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const { search } = useLocation()

  const queryText = searchParams.get('q') ?? ''
  const modeFilter = searchParams.get('mode') ?? 'all'
  const statusFilter = searchParams.get('status') ?? 'all'

  const demoQuery = useQuery({
    queryKey: ['demo-runs'],
    queryFn: fetchDemoRuns,
    enabled: demoMode,
  })
  const liveQuery = useRunsQuery()

  const active = demoMode ? demoQuery : liveQuery
  const runs: RunView[] | undefined = demoMode
    ? demoQuery.data
    : liveQuery.data?.map((r) => mapApiRun(r))

  const updateFilter = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams)
    if (!value || value === 'all') {
      next.delete(key)
    } else {
      next.set(key, value)
    }
    setSearchParams(next)
  }

  const filtered = (runs ?? []).filter((r) => {
    const matchesMode = modeFilter === 'all' || r.sourceMode === modeFilter
    const matchesStatus = statusFilter === 'all' || r.status === statusFilter
    const q = queryText.trim().toLowerCase()
    const matchesQuery =
      !q || r.runCode.toLowerCase().includes(q) || r.sampleCode.toLowerCase().includes(q)
    return matchesMode && matchesStatus && matchesQuery
  })

  const columns: ColumnDef<RunView, unknown>[] = [
    {
      accessorKey: 'runCode',
      header: 'Run Code',
      cell: ({ row }) => <span className="font-mono text-xs font-medium">{row.original.runCode}</span>,
    },
    {
      accessorKey: 'sampleCode',
      header: 'Sample',
      cell: ({ row }) => <span className="font-mono text-xs">{row.original.sampleCode}</span>,
    },
    {
      accessorKey: 'sourceMode',
      header: 'Source Mode',
      cell: ({ row }) => <SourceModeBadge mode={row.original.sourceMode} />,
    },
    {
      accessorKey: 'processedReads',
      header: 'Reads',
      cell: ({ row }) => (
        <span className="font-mono text-xs tabular-nums">
          {row.original.processedReads.toLocaleString()}
        </span>
      ),
    },
    {
      accessorKey: 'elapsedSeconds',
      header: 'Elapsed',
      cell: ({ row }) => (
        <span className="font-mono text-xs tabular-nums">
          {formatDuration(row.original.elapsedSeconds)}
        </span>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      id: 'actions',
      header: 'Action',
      enableSorting: false,
      cell: ({ row }) => (
        <Link
          to={`/runs/${row.original.id}`}
          state={{ returnSearch: search }}
          onClick={(e) => e.stopPropagation()}
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          <span>Open Monitor</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      ),
    },
  ]

  return (
    <PageContainer
      title="Live Runs"
      description={
        demoMode
          ? 'Search, sort, and inspect sequencing runs and simulated FASTQ replays (DEMO DATA fixtures).'
          : 'Search, sort, and inspect sequencing runs and simulated FASTQ replays.'
      }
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
      {/* Search & Filter Bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface p-3">
        <div className="relative min-w-52 flex-1">
          <Search
            className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            value={queryText}
            onChange={(e) => updateFilter('q', e.target.value)}
            placeholder="Search run or sample code..."
            aria-label="Search runs"
            className="h-8 w-full rounded-md border border-border bg-background pr-3 pl-8 text-xs text-foreground placeholder:text-muted-foreground"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted-foreground">Mode:</span>
          {(['all', 'simulated_replay', 'demo_data'] as const).map((m) => (
            <Button
              key={m}
              size="sm"
              variant={modeFilter === m ? 'primary' : 'secondary'}
              onClick={() => updateFilter('mode', m)}
            >
              {m === 'all' ? 'All' : m === 'simulated_replay' ? 'Simulated Replay' : 'Demo Data'}
            </Button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <label htmlFor="run-status-filter" className="text-xs text-muted-foreground">
            Status:
          </label>
          <select
            id="run-status-filter"
            value={statusFilter}
            onChange={(e) => updateFilter('status', e.target.value)}
            className="h-8 rounded-md border border-border bg-background px-2 text-xs text-foreground"
          >
            <option value="all">All</option>
            <option value="running">Running</option>
            <option value="healthy">Completed</option>
            <option value="candidate">Candidate</option>
            <option value="failed">Failed</option>
            <option value="not_assessed">Not assessed</option>
          </select>
        </div>
      </div>

      {active.isLoading && <LoadingState label="Loading runs..." />}
      {active.isError && (
        <ErrorState
          message={(active.error as Error).message}
          correlationId={(active.error as ApiClientError)?.correlationId}
          onRetry={() => void active.refetch()}
        />
      )}
      {!active.isLoading && !active.isError && filtered.length === 0 && (
        <EmptyState
          title="No runs match the selected filters"
          description="Clear search or filter criteria, or create a run via the API."
          action={
            <Button size="sm" onClick={() => setSearchParams({})}>
              Reset Filters
            </Button>
          }
        />
      )}
      {!active.isLoading && !active.isError && filtered.length > 0 && (
        <DataTable
          data={filtered}
          columns={columns}
          pageSize={5}
          onRowClick={(run) => navigate(`/runs/${run.id}`, { state: { returnSearch: search } })}
        />
      )}
    </PageContainer>
  )
}

export function NewRunPage() {
  return (
    <PageContainer
      title="New Run"
      description="Configure a file import or simulated FASTQ replay (Backend API required to execute)."
      breadcrumbs={[
        { label: 'StreamGuard', to: '/overview' },
        { label: 'Live Runs', to: '/runs' },
        { label: 'New Run' },
      ]}
    >
      <div className="rounded-xl border border-border bg-surface p-5">
        <p className="text-sm text-muted-foreground">
          Run submission requires the FastAPI ingestion endpoint (<code className="font-mono text-xs">POST /api/v1/runs</code>).
          A simulated replay will always be labeled <code className="font-mono text-xs">SIMULATED REPLAY</code>.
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

const BATCH_COLUMNS: ColumnDef<DemoBatch, unknown>[] = [
  {
    accessorKey: 'id',
    header: 'Batch ID',
    cell: ({ row }) => <span className="font-mono text-xs font-medium">{row.original.id}</span>,
  },
  {
    accessorKey: 'firstReadIndex',
    header: 'Read Range',
    cell: ({ row }) => (
      <span className="font-mono text-xs tabular-nums">
        {row.original.firstReadIndex.toLocaleString()}–{row.original.lastReadIndex.toLocaleString()}
      </span>
    ),
  },
  {
    accessorKey: 'readCount',
    header: 'Count',
    cell: ({ row }) => <span className="font-mono text-xs tabular-nums">{row.original.readCount}</span>,
  },
  {
    accessorKey: 'checksum',
    header: 'Checksum',
    cell: ({ row }) => <span className="font-mono text-xs">{row.original.checksum}</span>,
  },
  {
    accessorKey: 'status',
    header: 'Status',
    cell: ({ row }) => <StatusBadge status={row.original.status} />,
  },
  {
    accessorKey: 'latencyMs',
    header: 'Latency',
    cell: ({ row }) => (
      <span className="font-mono text-xs tabular-nums">{row.original.latencyMs} ms</span>
    ),
  },
  {
    accessorKey: 'retries',
    header: 'Retries',
    cell: ({ row }) => <span className="font-mono text-xs tabular-nums">{row.original.retries}</span>,
  },
]

export function RunDetailPage() {
  const demoMode = useShellStore((s) => s.demoMode)
  const { runId = 'demo-run-001' } = useParams()
  const location = useLocation()
  const [activeTab, setActiveTab] = useState<'monitor' | 'manifest'>('monitor')
  const returnSearch = (location.state as { returnSearch?: string } | null)?.returnSearch ?? ''

  const demoQuery = useQuery({
    queryKey: ['demo-run-detail', runId],
    queryFn: () => fetchDemoRunDetail(runId),
    enabled: demoMode,
  })
  const liveRunQuery = useRunQuery(runId)
  const liveBatchesQuery = useRunBatchesQuery(runId)
  const liveQcQuery = useRunQcQuery(runId)
  const liveManifestQuery = useRunManifestQuery(runId)
  const sse = useRunEventsStream(runId)

  const isLoading = demoMode
    ? demoQuery.isLoading
    : liveRunQuery.isLoading || liveBatchesQuery.isLoading
  const activeError = demoMode
    ? demoQuery.error
    : liveRunQuery.error ?? liveBatchesQuery.error

  const data: DemoRunDetail | undefined = demoMode
    ? demoQuery.data
    : liveRunQuery.data
      ? {
          run: { ...mapApiRun(liveRunQuery.data), isDemoFixture: true },
          qcSummary: {
            acceptedReads: liveQcQuery.data?.accepted_reads ?? 0,
            rejectedReads: liveQcQuery.data?.rejected_reads ?? 0,
            medianLengthBp: Math.round(liveQcQuery.data?.median_length ?? 0) || 1,
            medianQScore: liveQcQuery.data?.mean_q_score ?? 0,
            queuedBatches: (liveBatchesQuery.data ?? []).filter((b) => b.status === 'queued').length,
            processingBatches: (liveBatchesQuery.data ?? []).filter((b) => b.status === 'processing').length,
            completedBatches: (liveBatchesQuery.data ?? []).filter((b) => b.status === 'completed').length,
          },
          stages: [
            {
              stage: 'FASTQ Batching',
              status: liveBatchesQuery.data?.length ? 'healthy' : 'not_assessed',
              avgLatencyMs: 0,
              note: `${liveBatchesQuery.data?.length ?? 0} batch(es) persisted`,
            },
            {
              stage: 'QC Summary',
              status: liveQcQuery.data?.batches_completed ? 'healthy' : 'not_assessed',
              avgLatencyMs: 0,
              note: `${liveQcQuery.data?.batches_completed ?? 0} QC batch(es) completed`,
            },
          ],
          throughput: [],
          batches: (liveBatchesQuery.data ?? []).map(mapApiBatch),
          manifest: {
            inputFilename: String(
              liveManifestQuery.data?.artifacts[0]?.source_uri ?? 'Registered run artifact',
            ),
            inputSha256: String(liveManifestQuery.data?.artifacts[0]?.sha256 ?? 'See artifact'),
            batchSizeReads: liveBatchesQuery.data?.[0]?.read_count ?? 1,
            pipelineVersion: liveRunQuery.data.pipeline_profile_id,
            toolVersions: [],
          },
        }
      : undefined

  return (
    <PageContainer
      title={`Run Monitor · ${data?.run.runCode ?? runId}`}
      description={
        data
          ? `Sample ${data.run.sampleCode} · ${data.run.inputFormat.toUpperCase()}${demoMode ? ' (DEMO DATA)' : ''}`
          : 'Loading run details...'
      }
      breadcrumbs={[
        { label: 'StreamGuard', to: '/overview' },
        { label: 'Live Runs', to: `/runs${returnSearch}` },
        { label: data?.run.runCode ?? runId },
      ]}
      actions={
        data && (
          <div className="flex flex-wrap items-center gap-2">
            <SourceModeBadge mode={data.run.sourceMode} />
            <StatusBadge status={data.run.status} />
            {!demoMode && (
              <Badge tone={sse.connectionState === 'connected' ? 'success' : 'warning'}>
                SSE: {sse.connectionState}
              </Badge>
            )}
            <Button
              size="sm"
              variant="secondary"
              disabled
              title="Pause requires live backend run-control capability"
            >
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Pause (API Offline)</span>
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled
              title="Stop/Cancel requires live backend run-control capability"
            >
              <Square className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Stop (API Offline)</span>
            </Button>
          </div>
        )
      }
    >
      {!demoMode && sse.sequenceGapDetected && (
        <div
          role="status"
          className="rounded-xl border border-warning-border bg-warning-surface px-4 py-2 text-xs text-warning"
        >
          Event sequence gap detected on SSE stream; authoritative state was refetched from API.
        </div>
      )}
      {isLoading && <LoadingState label="Loading run monitor..." />}
      {activeError && (
        <ErrorState
          message={(activeError as Error).message}
          correlationId={(activeError as ApiClientError)?.correlationId}
          onRetry={() => {
            if (demoMode) {
              void demoQuery.refetch()
            } else {
              void liveRunQuery.refetch()
              void liveBatchesQuery.refetch()
              void liveQcQuery.refetch()
            }
          }}
        />
      )}

      {data && (
        <>
          {data.run.sourceMode === 'simulated_replay' && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-info-border bg-info-surface px-4 py-2 text-xs text-info">
              <span>
                <strong>Simulated Replay Active (DEMO):</strong> Replaying completed FASTQ at{' '}
                <span className="font-mono">{data.run.replaySpeedFactor ?? 1}x</span> simulated clock rate. Not a connected Nanopore device.
              </span>
              <span className="font-mono">Profile: {data.run.pipelineProfile}</span>
            </div>
          )}

          {/* Monitor / Manifest Tabs */}
          <div className="flex items-center justify-between border-b border-border pb-2">
            <div className="flex gap-1.5" role="tablist" aria-label="Run monitor sections">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'monitor'}
                onClick={() => setActiveTab('monitor')}
                className={cn(
                  'rounded-md px-3 py-1.5 text-xs font-medium',
                  activeTab === 'monitor'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-surface-muted text-foreground',
                )}
              >
                Monitor
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'manifest'}
                onClick={() => setActiveTab('manifest')}
                className={cn(
                  'rounded-md px-3 py-1.5 text-xs font-medium',
                  activeTab === 'manifest'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-surface-muted text-foreground',
                )}
              >
                Manifest &amp; Provenance
              </button>
            </div>
            <Link
              to={`/runs${returnSearch}`}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to Live Runs</span>
            </Link>
          </div>

          {activeTab === 'monitor' ? (
            <>
              <div className="grid gap-4 lg:grid-cols-3">
                <div className="lg:col-span-2">
                  <ThroughputChartCard
                    title="Run Throughput & Cumulative Reads"
                    data={data.throughput}
                  />
                </div>

                <section className="rounded-xl border border-border bg-surface p-4">
                  <h2 className="mb-3 text-sm font-semibold text-foreground">QC &amp; Batch Summary</h2>
                  <dl className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <dt className="text-muted-foreground">Accepted Reads</dt>
                      <dd className="font-mono text-sm font-semibold tabular-nums">
                        {data.qcSummary.acceptedReads.toLocaleString()}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Rejected Reads</dt>
                      <dd className="font-mono text-sm font-semibold tabular-nums">
                        {data.qcSummary.rejectedReads.toLocaleString()}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Median Length</dt>
                      <dd className="font-mono text-sm font-semibold tabular-nums">
                        {data.qcSummary.medianLengthBp.toLocaleString()} bp
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Median Q-Score</dt>
                      <dd className="font-mono text-sm font-semibold tabular-nums">
                        Q{data.qcSummary.medianQScore}
                      </dd>
                    </div>
                    <div className="col-span-2 border-t border-border pt-2">
                      <dt className="text-muted-foreground">Batch Queue State</dt>
                      <dd className="mt-1 font-mono text-xs tabular-nums">
                        {data.qcSummary.completedBatches} done · {data.qcSummary.processingBatches} processing ·{' '}
                        {data.qcSummary.queuedBatches} queued
                      </dd>
                    </div>
                  </dl>
                </section>
              </div>

              {/* Pipeline Stage Timeline */}
              <section className="rounded-xl border border-border bg-surface p-4">
                <h2 className="mb-3 text-sm font-semibold text-foreground">Pipeline Stage Timeline</h2>
                <div className="flex flex-wrap gap-2">
                  {data.stages.map((st, idx) => (
                    <div
                      key={st.stage}
                      className="flex items-center gap-2 rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs"
                    >
                      <span className="font-mono text-muted-foreground">{idx + 1}.</span>
                      <span className="font-medium text-foreground">{st.stage}</span>
                      <StatusBadge status={st.status} />
                    </div>
                  ))}
                </div>
              </section>

              {/* Batches Table */}
              <section className="space-y-2">
                <h2 className="text-sm font-semibold text-foreground">Recent Batches</h2>
                <DataTable
                  data={data.batches}
                  columns={BATCH_COLUMNS}
                  pageSize={5}
                  initialSorting={[{ id: 'id', desc: true }]}
                />
              </section>
            </>
          ) : (
            <section className="rounded-xl border border-border bg-surface p-5">
              <h2 className="mb-3 text-sm font-semibold text-foreground">Run Manifest &amp; Provenance</h2>
              <dl className="grid gap-3 text-xs sm:grid-cols-2">
                <div>
                  <dt className="text-muted-foreground">Input Filename</dt>
                  <dd className="mt-0.5 font-mono text-foreground">{data.manifest.inputFilename}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Pipeline Version</dt>
                  <dd className="mt-0.5 font-mono text-foreground">{data.manifest.pipelineVersion}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-muted-foreground">Input SHA-256</dt>
                  <dd className="mt-0.5 break-all font-mono text-foreground">{data.manifest.inputSha256}</dd>
                </div>
              </dl>
              <h3 className="mt-5 mb-2 text-xs font-semibold text-foreground">Tool &amp; Adapter Versions</h3>
              <div className="flex flex-wrap gap-2">
                {data.manifest.toolVersions.map((t) => (
                  <Badge key={t.name} tone="neutral">
                    <span className="font-mono">{t.name}</span>
                    <span>({t.version})</span>
                    <span className="text-muted-foreground">· {t.status}</span>
                  </Badge>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </PageContainer>
  )
}
