import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { ColumnDef } from '@tanstack/react-table'
import { ArrowLeft, ArrowRight, Check } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { DataTable } from '@/components/data-display/data-table'
import { DetailDrawer } from '@/components/data-display/detail-drawer'
import { EvidenceStateBadge, SourceModeBadge } from '@/components/data-display/status-badges'
import { EmptyState, ErrorState, LoadingState } from '@/components/feedback/state-views'
import { PageContainer } from '@/components/layout/page-container'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { ApiClientError } from '@/lib/api-client'
import { fetchDemoAlert, fetchDemoAlerts, type DemoAlert } from '@/lib/fixtures'
import { type AlertView, mapApiAlert } from '@/lib/mappers'
import { useAcknowledgeAlertMutation, useAlertQuery, useAlertsQuery } from '@/lib/queries'
import { useShellStore } from '@/stores/shell-store'

function AlertEvidenceBody({
  alert,
  onAcknowledge,
  isDemo,
}: {
  alert: AlertView
  onAcknowledge: (id: string) => void
  isDemo: boolean
}) {
  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <EvidenceStateBadge state={alert.evidenceState} />
        <Badge tone={alert.severity === 'high' ? 'danger' : alert.severity === 'medium' ? 'warning' : 'neutral'}>
          Severity: {alert.severity}
        </Badge>
        <Badge tone={alert.acknowledgement === 'acknowledged' ? 'success' : 'neutral'}>
          Ack: {alert.acknowledgement}
        </Badge>
      </div>

      <div className="rounded-lg border border-border bg-surface-muted p-3">
        <div className="font-semibold text-foreground">1. Direct Observation</div>
        <p className="mt-1 text-muted-foreground">{alert.directObservation}</p>
      </div>

      <div className="rounded-lg border border-border bg-surface-muted p-3">
        <div className="font-semibold text-foreground">2. System Inference &amp; Boundaries</div>
        <p className="mt-1 text-muted-foreground">{alert.inference}</p>
      </div>

      <div>
        <div className="font-semibold text-foreground">3. Supporting Evidence</div>
        <ul className="mt-1 list-disc space-y-1 pl-4 text-muted-foreground">
          {alert.supportingEvidence.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>

      <div>
        <div className="font-semibold text-foreground">4. Missing or Contradictory Evidence</div>
        <ul className="mt-1 list-disc space-y-1 pl-4 text-muted-foreground">
          {alert.missingOrContradictory.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>

      <dl className="grid grid-cols-1 gap-2 rounded-lg border border-border p-3 sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground">Threshold / Policy Config</dt>
          <dd className="font-mono text-foreground">{alert.thresholdConfigVersion}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Tool &amp; Database Versions</dt>
          <dd className="font-mono text-foreground">{alert.toolAndDbVersions}</dd>
        </div>
      </dl>

      <div>
        <div className="mb-1.5 font-semibold text-foreground">5. Evidence-State History</div>
        <ul className="space-y-1.5">
          {alert.stateHistory.map((h) => (
            <li key={`${h.timestamp}-${h.state}`} className="flex items-center gap-2">
              <span className="font-mono text-[11px] text-muted-foreground">{h.timestamp}</span>
              <EvidenceStateBadge state={h.state} />
              <span className="text-muted-foreground">{h.note}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <span className="text-[11px] text-muted-foreground">
          Acknowledging records reviewer follow-up only (DEMO fixture); it never changes evidence state.
        </span>
        <Button
          size="sm"
          variant={alert.acknowledgement === 'acknowledged' ? 'secondary' : 'primary'}
          disabled={alert.acknowledgement === 'acknowledged'}
          onClick={() => onAcknowledge(alert.id)}
        >
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {alert.acknowledgement === 'acknowledged'
              ? isDemo
                ? 'Acknowledged (Fixture)'
                : 'Acknowledged'
              : isDemo
                ? 'Acknowledge (Fixture Only)'
                : 'Acknowledge Alert'}
          </span>
        </Button>
      </div>
    </div>
  )
}

export function AlertsListPage() {
  const demoMode = useShellStore((s) => s.demoMode)
  const [searchParams, setSearchParams] = useSearchParams()
  const queryClient = useQueryClient()
  const { search } = useLocation()
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const stateFilter = searchParams.get('state') ?? 'all'
  const categoryFilter = searchParams.get('category') ?? 'all'
  const ackFilter = searchParams.get('ack') ?? 'all'

  const demoQuery = useQuery({
    queryKey: ['demo-alerts'],
    queryFn: fetchDemoAlerts,
    enabled: demoMode,
  })
  const liveQuery = useAlertsQuery()
  const ackMutation = useAcknowledgeAlertMutation()

  const active = demoMode ? demoQuery : liveQuery
  const alerts: AlertView[] | undefined = demoMode
    ? demoQuery.data
    : liveQuery.data?.map(mapApiAlert)

  const updateFilter = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams)
    if (value === 'all') next.delete(key)
    else next.set(key, value)
    setSearchParams(next)
  }

  const handleAcknowledge = (id: string) => {
    if (demoMode) {
      queryClient.setQueryData<DemoAlert[]>(['demo-alerts'], (prev) =>
        (prev ?? []).map((a) => (a.id === id ? { ...a, acknowledgement: 'acknowledged' } : a)),
      )
    } else {
      ackMutation.mutate({ alertId: id, status: 'acknowledged' })
    }
  }

  const filtered = (alerts ?? []).filter((a) => {
    const matchesState = stateFilter === 'all' || a.evidenceState === stateFilter
    const matchesCat = categoryFilter === 'all' || a.category === categoryFilter
    const matchesAck = ackFilter === 'all' || a.acknowledgement === ackFilter
    return matchesState && matchesCat && matchesAck
  })

  const selectedAlert = (alerts ?? []).find((a) => a.id === selectedId) ?? null

  const columns: ColumnDef<AlertView, unknown>[] = [
    {
      accessorKey: 'title',
      header: 'Finding',
      cell: ({ row }) => <span className="text-xs font-medium">{row.original.title}</span>,
    },
    {
      accessorKey: 'category',
      header: 'Category',
      cell: ({ row }) => <Badge tone="neutral">{row.original.category}</Badge>,
    },
    {
      accessorKey: 'evidenceState',
      header: 'Evidence State',
      cell: ({ row }) => <EvidenceStateBadge state={row.original.evidenceState} />,
    },
    {
      accessorKey: 'severity',
      header: 'Severity',
      cell: ({ row }) => <span className="text-xs capitalize">{row.original.severity}</span>,
    },
    {
      accessorKey: 'acknowledgement',
      header: 'Acknowledgement',
      cell: ({ row }) => <span className="text-xs capitalize">{row.original.acknowledgement}</span>,
    },
    {
      accessorKey: 'sampleCode',
      header: 'Sample / Run',
      cell: ({ row }) => (
        <div className="font-mono text-[11px]">
          <div>{row.original.sampleCode}</div>
          <div className="text-muted-foreground">{row.original.runCode}</div>
        </div>
      ),
    },
    {
      id: 'action',
      header: 'Action',
      enableSorting: false,
      cell: ({ row }) => (
        <Link
          to={`/alerts/${row.original.id}`}
          state={{ returnSearch: search }}
          onClick={(e) => e.stopPropagation()}
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          <span>Full Detail</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      ),
    },
  ]

  return (
    <PageContainer
      title="Alerts & Evidence"
      description={
        demoMode
          ? 'Evidence states are kept strictly separate from operational severity and acknowledgement (DEMO DATA).'
          : 'Evidence states are kept strictly separate from operational severity and acknowledgement.'
      }
      breadcrumbs={[{ label: 'StreamGuard', to: '/overview' }, { label: 'Alerts & Evidence' }]}
      actions={demoMode ? <SourceModeBadge mode="demo_data" /> : undefined}
    >
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted-foreground">Evidence state:</span>
          {(['all', 'observed', 'candidate', 'supported'] as const).map((st) => (
            <Button
              key={st}
              size="sm"
              variant={stateFilter === st ? 'primary' : 'secondary'}
              onClick={() => updateFilter('state', st)}
            >
              {st}
            </Button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <label htmlFor="alert-category-filter" className="text-xs text-muted-foreground">
            Category:
          </label>
          <select
            id="alert-category-filter"
            value={categoryFilter}
            onChange={(e) => updateFilter('category', e.target.value)}
            className="h-8 rounded-md border border-border bg-background px-2 text-xs text-foreground"
          >
            <option value="all">All</option>
            <option value="amr_marker">amr_marker</option>
            <option value="taxon_signal">taxon_signal</option>
            <option value="strain_signal">strain_signal</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <label htmlFor="alert-ack-filter" className="text-xs text-muted-foreground">
            Ack:
          </label>
          <select
            id="alert-ack-filter"
            value={ackFilter}
            onChange={(e) => updateFilter('ack', e.target.value)}
            className="h-8 rounded-md border border-border bg-background px-2 text-xs text-foreground"
          >
            <option value="all">All</option>
            <option value="open">Open</option>
            <option value="acknowledged">Acknowledged</option>
          </select>
        </div>
      </div>

      {active.isLoading && <LoadingState label="Loading alerts..." />}
      {active.isError && (
        <ErrorState
          message={(active.error as Error).message}
          correlationId={(active.error as ApiClientError)?.correlationId}
          onRetry={() => void active.refetch()}
        />
      )}
      {!active.isLoading && !active.isError && filtered.length === 0 && (
        <EmptyState
          title="No alerts match the current filters"
          description="Reset filters or await new evidence evaluations."
          action={<Button size="sm" onClick={() => setSearchParams({})}>Reset Alert Filters</Button>}
        />
      )}
      {!active.isLoading && !active.isError && filtered.length > 0 && (
        <DataTable
          data={filtered}
          columns={columns}
          pageSize={10}
          onRowClick={(alert) => setSelectedId(alert.id)}
        />
      )}

      <DetailDrawer
        open={selectedAlert !== null}
        onClose={() => setSelectedId(null)}
        title={selectedAlert?.title ?? 'Alert Evidence'}
        subtitle={selectedAlert ? `${selectedAlert.sampleCode} · ${selectedAlert.runCode}` : undefined}
      >
        {selectedAlert && (
          <AlertEvidenceBody
            alert={selectedAlert}
            onAcknowledge={handleAcknowledge}
            isDemo={demoMode}
          />
        )}
      </DetailDrawer>
    </PageContainer>
  )
}

export function AlertDetailPage() {
  const demoMode = useShellStore((s) => s.demoMode)
  const { alertId = 'demo-alert-001' } = useParams()
  const location = useLocation()
  const queryClient = useQueryClient()
  const returnSearch = (location.state as { returnSearch?: string } | null)?.returnSearch ?? ''

  const demoQuery = useQuery({
    queryKey: ['demo-alert', alertId],
    queryFn: () => fetchDemoAlert(alertId),
    enabled: demoMode,
  })
  const liveQuery = useAlertQuery(alertId)
  const ackMutation = useAcknowledgeAlertMutation()

  const active = demoMode ? demoQuery : liveQuery
  const alert: AlertView | undefined = demoMode
    ? demoQuery.data
    : liveQuery.data
      ? mapApiAlert(liveQuery.data)
      : undefined

  const handleAcknowledge = (id: string) => {
    if (demoMode) {
      queryClient.setQueryData<DemoAlert>(['demo-alert', id], (prev) =>
        prev ? { ...prev, acknowledgement: 'acknowledged' } : prev,
      )
      queryClient.setQueryData<DemoAlert[]>(['demo-alerts'], (prev) =>
        (prev ?? []).map((a) => (a.id === id ? { ...a, acknowledgement: 'acknowledged' } : a)),
      )
    } else {
      ackMutation.mutate({ alertId: id, status: 'acknowledged' })
    }
  }

  return (
    <PageContainer
      title={alert?.title ?? `Alert Evidence · ${alertId}`}
      description={
        demoMode
          ? 'Full evidence breakdown and operational acknowledgement (DEMO DATA fixture).'
          : 'Full evidence breakdown and operational acknowledgement.'
      }
      breadcrumbs={[
        { label: 'StreamGuard', to: '/overview' },
        { label: 'Alerts & Evidence', to: `/alerts${returnSearch}` },
        { label: alertId },
      ]}
      actions={alert && <EvidenceStateBadge state={alert.evidenceState} />}
    >
      {active.isLoading && <LoadingState label="Loading alert detail..." />}
      {active.isError && (
        <ErrorState
          message={(active.error as Error).message}
          correlationId={(active.error as ApiClientError)?.correlationId}
          onRetry={() => void active.refetch()}
        />
      )}
      {alert && (
        <div className="space-y-4 rounded-xl border border-border bg-surface p-5">
          <AlertEvidenceBody alert={alert} onAcknowledge={handleAcknowledge} isDemo={demoMode} />
          <div>
            <Link
              to={`/alerts${returnSearch}`}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to Alerts</span>
            </Link>
          </div>
        </div>
      )}
    </PageContainer>
  )
}
