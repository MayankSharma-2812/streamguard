import { useQuery } from '@tanstack/react-query'
import type { ColumnDef } from '@tanstack/react-table'
import { ArrowRight } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { ThroughputChartCard } from '@/components/charts/throughput-chart-card'
import { DataTable } from '@/components/data-display/data-table'
import {
  EvidenceStateBadge,
  SourceModeBadge,
  StatusBadge,
} from '@/components/data-display/status-badges'
import { ErrorState, LoadingState } from '@/components/feedback/state-views'
import { PageContainer } from '@/components/layout/page-container'
import { fetchDemoOverview, type DemoRun } from '@/lib/fixtures'

function formatDuration(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

const ACTIVE_RUN_COLUMNS: ColumnDef<DemoRun, unknown>[] = [
  {
    accessorKey: 'runCode',
    header: 'Run ID',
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
]

export function OverviewPage() {
  const navigate = useNavigate()
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['demo-overview'],
    queryFn: fetchDemoOverview,
  })

  return (
    <PageContainer
      title="Overview"
      description="Operational command center for incremental Nanopore analysis (DEMO DATA fixtures)."
      breadcrumbs={[{ label: 'StreamGuard' }, { label: 'Overview' }]}
      actions={
        <div className="flex items-center gap-2">
          <SourceModeBadge mode="demo_data" />
          <Link
            to="/runs/new"
            className="inline-flex h-9 items-center rounded-lg bg-primary px-3.5 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            + New Run
          </Link>
        </div>
      }
    >
      {isLoading && <LoadingState label="Loading overview fixtures..." />}
      {isError && (
        <ErrorState message={(error as Error).message} onRetry={() => void refetch()} />
      )}

      {data && (
        <>
          {/* Operational Status Strip */}
          <section
            aria-label="Workspace operational summary"
            className="grid grid-cols-2 rounded-xl border border-border bg-surface sm:grid-cols-5"
          >
            <div className="border-b border-r border-border p-3.5 sm:border-b-0">
              <div className="text-xs text-muted-foreground">Active Runs</div>
              <div className="mt-1 font-mono text-base font-semibold tabular-nums">
                {data.summary.activeRunsCount}
              </div>
            </div>
            <div className="border-b border-border p-3.5 sm:border-b-0 sm:border-r">
              <div className="text-xs text-muted-foreground">Reads Processed</div>
              <div className="mt-1 font-mono text-base font-semibold tabular-nums">
                {data.summary.totalReadsProcessed.toLocaleString()}
              </div>
            </div>
            <div className="border-b border-r border-border p-3.5 sm:border-b-0">
              <div className="text-xs text-muted-foreground">Queue Backlog</div>
              <div className="mt-1 font-mono text-base font-semibold tabular-nums">
                {data.summary.queueBacklogBatches} batches
              </div>
            </div>
            <div className="border-r border-border p-3.5">
              <div className="text-xs text-muted-foreground">Workers Healthy</div>
              <div className="mt-1 font-mono text-sm font-semibold tabular-nums">
                {data.summary.workersHealthyLabel}
              </div>
            </div>
            <div className="p-3.5">
              <div className="text-xs text-muted-foreground">Open Evidence Alerts</div>
              <div className="mt-1 font-mono text-base font-semibold tabular-nums">
                {data.summary.openAlertsCount}
              </div>
            </div>
          </section>

          {/* Throughput Chart + Pipeline Stage Health */}
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <ThroughputChartCard
                title="Workspace Read Throughput & Cumulative Reads"
                data={data.throughput}
              />
            </div>

            <section className="rounded-xl border border-border bg-surface p-4">
              <h2 className="mb-3 text-sm font-semibold text-foreground">Pipeline Stage Health</h2>
              <ul className="space-y-2.5 text-xs">
                {data.stageHealth.map((st) => (
                  <li
                    key={st.stage}
                    className="flex items-center justify-between gap-2 border-b border-border pb-2 last:border-none last:pb-0"
                  >
                    <div>
                      <div className="font-medium text-foreground">{st.stage}</div>
                      <div className="text-[11px] text-muted-foreground">{st.note}</div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {st.avgLatencyMs > 0 && (
                        <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                          {st.avgLatencyMs}ms
                        </span>
                      )}
                      <StatusBadge status={st.status} />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* Active Runs Table */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">Recent &amp; Active Runs</h2>
              <Link
                to="/runs"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <span>View all runs</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
            <DataTable
              data={data.activeRuns}
              columns={ACTIVE_RUN_COLUMNS}
              pageSize={4}
              onRowClick={(run) => navigate(`/runs/${run.id}`)}
            />
          </section>

          {/* Recent Activity + Alert Preview */}
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-xl border border-border bg-surface p-4">
              <h2 className="mb-3 text-sm font-semibold text-foreground">Recent Activity</h2>
              <ul className="space-y-2 text-xs">
                {data.recentActivity.map((act) => (
                  <li
                    key={act.id}
                    className="flex items-start justify-between gap-3 border-b border-border pb-2 last:border-none last:pb-0"
                  >
                    <div>
                      <span className="font-mono font-semibold text-foreground">{act.runCode}</span>{' '}
                      <span className="text-muted-foreground">{act.message}</span>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">
                      {act.timestamp}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-xl border border-border bg-surface p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-foreground">
                  Alert Preview (State ≠ Severity)
                </h2>
                <Link
                  to="/alerts"
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  <span>Alert center</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
              <ul className="space-y-2 text-xs">
                {data.recentAlerts.map((alert) => (
                  <li
                    key={alert.id}
                    className="flex items-center justify-between gap-2 border-b border-border pb-2 last:border-none last:pb-0"
                  >
                    <div className="min-w-0">
                      <Link
                        to={`/alerts/${alert.id}`}
                        className="block truncate font-medium text-foreground hover:text-primary hover:underline"
                      >
                        {alert.title}
                      </Link>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {alert.sampleCode} · Severity: {alert.severity}
                      </span>
                    </div>
                    <EvidenceStateBadge state={alert.evidenceState} />
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}
    </PageContainer>
  )
}
