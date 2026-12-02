import { useQuery } from '@tanstack/react-query'
import type { ColumnDef } from '@tanstack/react-table'
import { ArrowLeft, ArrowRight, Download } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { DataTable } from '@/components/data-display/data-table'
import { SourceModeBadge, StatusBadge } from '@/components/data-display/status-badges'
import { ErrorState, LoadingState } from '@/components/feedback/state-views'
import { PageContainer } from '@/components/layout/page-container'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { ApiClientError } from '@/lib/api-client'
import {
  fetchDemoExperiment,
  fetchDemoExperiments,
} from '@/lib/fixtures'
import { type ExperimentView, mapApiExperiment } from '@/lib/mappers'
import {
  useExperimentBenchmarksQuery,
  useExperimentQuery,
  useExperimentsQuery,
} from '@/lib/queries'
import { useShellStore } from '@/stores/shell-store'

const EXPERIMENT_COLUMNS: ColumnDef<ExperimentView, unknown>[] = [
  {
    accessorKey: 'name',
    header: 'Experiment',
    cell: ({ row }) => <span className="text-xs font-medium">{row.original.name}</span>,
  },
  {
    accessorKey: 'datasetRef',
    header: 'Dataset Ref',
    cell: ({ row }) => <span className="font-mono text-xs">{row.original.datasetRef}</span>,
  },
  {
    accessorKey: 'hasGroundTruth',
    header: 'Ground Truth',
    cell: ({ row }) => (
      <Badge tone={row.original.hasGroundTruth ? 'info' : 'neutral'}>
        {row.original.hasGroundTruth ? 'Labeled (DEMO)' : 'Unlabeled'}
      </Badge>
    ),
  },
  {
    accessorKey: 'status',
    header: 'Status',
    cell: ({ row }) => <StatusBadge status={row.original.status} />,
  },
  {
    id: 'action',
    header: 'Action',
    enableSorting: false,
    cell: ({ row }) => (
      <Link
        to={`/experiments/${row.original.id}`}
        onClick={(e) => e.stopPropagation()}
        className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
      >
        <span>Open Experiment</span>
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </Link>
    ),
  },
]

export function ExperimentsListPage() {
  const demoMode = useShellStore((s) => s.demoMode)
  const navigate = useNavigate()
  const demoQuery = useQuery({
    queryKey: ['demo-experiments'],
    queryFn: fetchDemoExperiments,
    enabled: demoMode,
  })
  const liveQuery = useExperimentsQuery()

  const active = demoMode ? demoQuery : liveQuery
  const rows: ExperimentView[] | undefined = demoMode
    ? demoQuery.data
    : liveQuery.data?.map((e) => mapApiExperiment(e))

  return (
    <PageContainer
      title="Experiments & Benchmarking"
      description={
        demoMode
          ? 'Compare incremental replay checkpoints against full-run baselines (DEMO DATA fixtures).'
          : 'Compare incremental replay checkpoints against full-run baselines.'
      }
      breadcrumbs={[{ label: 'StreamGuard', to: '/overview' }, { label: 'Experiments' }]}
      actions={demoMode ? <SourceModeBadge mode="demo_data" /> : undefined}
    >
      {active.isLoading && <LoadingState label="Loading experiments..." />}
      {active.isError && (
        <ErrorState
          message={(active.error as Error).message}
          correlationId={(active.error as ApiClientError)?.correlationId}
          onRetry={() => void active.refetch()}
        />
      )}
      {rows && (
        <DataTable
          data={rows}
          columns={EXPERIMENT_COLUMNS}
          pageSize={10}
          onRowClick={(exp) => navigate(`/experiments/${exp.id}`)}
        />
      )}
    </PageContainer>
  )
}

export function ExperimentDetailPage() {
  const demoMode = useShellStore((s) => s.demoMode)
  const { experimentId = 'demo-exp-001' } = useParams()
  const demoQuery = useQuery({
    queryKey: ['demo-experiment', experimentId],
    queryFn: () => fetchDemoExperiment(experimentId),
    enabled: demoMode,
  })
  const liveExpQuery = useExperimentQuery(experimentId)
  const liveBenchQuery = useExperimentBenchmarksQuery(experimentId)

  const isLoading = demoMode
    ? demoQuery.isLoading
    : liveExpQuery.isLoading || liveBenchQuery.isLoading
  const activeError = demoMode
    ? demoQuery.error
    : liveExpQuery.error ?? liveBenchQuery.error

  const data: ExperimentView | undefined = demoMode
    ? demoQuery.data
    : liveExpQuery.data
      ? mapApiExperiment(liveExpQuery.data, liveBenchQuery.data ?? [])
      : undefined

  const handleExportManifest = () => {
    if (!data) return
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = demoMode ? `${data.id}-manifest-demo.json` : `${data.id}-manifest.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <PageContainer
      title={data?.name ?? `Experiment · ${experimentId}`}
      description={
        data
          ? `${data.datasetRef} · Profile: ${data.replayProfile}${demoMode ? ' (DEMO DATA)' : ''}`
          : 'Loading experiment...'
      }
      breadcrumbs={[
        { label: 'StreamGuard', to: '/overview' },
        { label: 'Experiments', to: '/experiments' },
        { label: experimentId },
      ]}
      actions={
        data && (
          <div className="flex items-center gap-2">
            {demoMode && <SourceModeBadge mode="demo_data" />}
            <Button size="sm" variant="secondary" onClick={handleExportManifest}>
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export Manifest JSON</span>
            </Button>
          </div>
        )
      }
    >
      {isLoading && <LoadingState label="Loading experiment details..." />}
      {activeError && (
        <ErrorState
          message={(activeError as Error).message}
          correlationId={(activeError as ApiClientError)?.correlationId}
          onRetry={() => {
            if (demoMode) {
              void demoQuery.refetch()
            } else {
              void liveExpQuery.refetch()
              void liveBenchQuery.refetch()
            }
          }}
        />
      )}

      {data && (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-xl border border-border bg-surface p-4">
              <h2 className="mb-2 text-sm font-semibold text-foreground">
                Batch vs. Incremental Comparison
              </h2>
              <p className="text-xs text-muted-foreground">{data.batchVsIncrementalNote}</p>
            </section>

            <section className="rounded-xl border border-border bg-surface p-4">
              <h2 className="mb-2 text-sm font-semibold text-foreground">
                Evaluation Metrics
              </h2>
              {data.hasGroundTruth && data.metrics ? (
                <dl className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                  <div>
                    <dt className="text-muted-foreground">Precision (DEMO)</dt>
                    <dd className="font-mono text-sm font-semibold tabular-nums">
                      {data.metrics.precision.toFixed(2)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Recall (DEMO)</dt>
                    <dd className="font-mono text-sm font-semibold tabular-nums">
                      {data.metrics.recall.toFixed(2)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">F1 (DEMO)</dt>
                    <dd className="font-mono text-sm font-semibold tabular-nums">
                      {data.metrics.f1.toFixed(2)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">False-Alert Rate</dt>
                    <dd className="font-mono text-sm font-semibold tabular-nums">
                      {data.metrics.falseAlertRate.toFixed(2)}
                    </dd>
                  </div>
                </dl>
              ) : (
                <div className="rounded-lg border border-border bg-surface-muted p-3 text-xs text-muted-foreground">
                  <strong className="text-foreground">Unavailable / Not measured:</strong> No labeled ground truth exists for this dataset. Metrics are omitted rather than substituted.
                </div>
              )}
            </section>
          </div>

          <section className="rounded-xl border border-border bg-surface p-4">
            <h2 className="mb-3 text-sm font-semibold text-foreground">Replay Checkpoints</h2>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="px-3 py-2 font-semibold">Read Count</th>
                    <th className="px-3 py-2 font-semibold">Simulated Elapsed (s)</th>
                    <th className="px-3 py-2 font-semibold">Candidates</th>
                    <th className="px-3 py-2 font-semibold">Supported</th>
                  </tr>
                </thead>
                <tbody>
                  {data.checkpoints.map((cp) => (
                    <tr key={cp.readCount} className="border-b border-border last:border-none">
                      <td className="px-3 py-2 font-mono tabular-nums">{cp.readCount.toLocaleString()}</td>
                      <td className="px-3 py-2 font-mono tabular-nums">{cp.elapsedSimSec}s</td>
                      <td className="px-3 py-2 font-mono tabular-nums">{cp.candidateCount}</td>
                      <td className="px-3 py-2 font-mono tabular-nums">{cp.supportedCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <Link
            to="/experiments"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Experiments</span>
          </Link>
        </div>
      )}
    </PageContainer>
  )
}
