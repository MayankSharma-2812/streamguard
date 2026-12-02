import { useQuery } from '@tanstack/react-query'
import type { ColumnDef } from '@tanstack/react-table'
import { AlertCircle, ArrowLeft, ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { DataTable } from '@/components/data-display/data-table'
import { SourceModeBadge, StatusBadge } from '@/components/data-display/status-badges'
import { EmptyState, ErrorState, LoadingState } from '@/components/feedback/state-views'
import { PageContainer } from '@/components/layout/page-container'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { AmrFindingsView } from '@/features/amr/amr-table-and-drawer'
import type { ApiClientError } from '@/lib/api-client'
import {
  fetchDemoAmrFindings,
  fetchDemoSample,
  fetchDemoSampleProvenance,
  fetchDemoSamples,
  fetchDemoTaxonomy,
  type DemoTaxonFinding,
} from '@/lib/fixtures'
import {
  type SampleView,
  mapApiAmrFinding,
  mapApiSample,
} from '@/lib/mappers'
import {
  useAllSamplesQuery,
  useSampleAmrQuery,
  useSampleQuery,
  useSampleTaxonomyQuery,
} from '@/lib/queries'
import { cn } from '@/lib/utils'
import { useShellStore } from '@/stores/shell-store'

export function SamplesListPage() {
  const demoMode = useShellStore((s) => s.demoMode)
  const selectedWorkspace = useShellStore((s) => s.selectedWorkspace)
  const [searchParams, setSearchParams] = useSearchParams()
  const typeFilter = searchParams.get('type') ?? 'all'
  const { search } = useLocation()
  const navigate = useNavigate()

  const demoQuery = useQuery({
    queryKey: ['demo-samples', selectedWorkspace],
    queryFn: () => fetchDemoSamples(selectedWorkspace),
    enabled: demoMode,
  })
  const liveQuery = useAllSamplesQuery()

  const active = demoMode ? demoQuery : liveQuery
  const samples: SampleView[] | undefined = demoMode
    ? demoQuery.data
    : liveQuery.data?.map(mapApiSample)

  const filtered = (samples ?? []).filter((s) => typeFilter === 'all' || s.sourceType === typeFilter)

  const columns: ColumnDef<SampleView, unknown>[] = [
    {
      accessorKey: 'sampleCode',
      header: 'Sample Code',
      cell: ({ row }) => <span className="font-mono text-xs font-medium">{row.original.sampleCode}</span>,
    },
    {
      accessorKey: 'sourceType',
      header: 'Source Type',
      cell: ({ row }) => <span className="text-xs">{row.original.sourceType}</span>,
    },
    {
      accessorKey: 'totalReads',
      header: 'Reads',
      cell: ({ row }) => (
        <span className="font-mono text-xs tabular-nums">
          {row.original.totalReads.toLocaleString()}
        </span>
      ),
    },
    {
      accessorKey: 'latestCheckpoint',
      header: 'Latest Checkpoint',
      cell: ({ row }) => <span className="font-mono text-xs">{row.original.latestCheckpoint}</span>,
    },
    {
      id: 'action',
      header: 'Action',
      enableSorting: false,
      cell: ({ row }) => (
        <Link
          to={`/samples/${row.original.id}`}
          state={{ returnSearch: search }}
          onClick={(e) => e.stopPropagation()}
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          <span>Explore Sample</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      ),
    },
  ]

  return (
    <PageContainer
      title="Samples"
      description={
        demoMode
          ? `Registered biological samples in workspace "${selectedWorkspace}" (DEMO DATA fixtures).`
          : 'Registered biological samples from live StreamGuard API.'
      }
      breadcrumbs={[{ label: 'StreamGuard', to: '/overview' }, { label: 'Samples' }]}
      actions={demoMode ? <SourceModeBadge mode="demo_data" /> : undefined}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground">Source type:</span>
        {(['all', 'wastewater', 'mock_community'] as const).map((t) => (
          <Button
            key={t}
            size="sm"
            variant={typeFilter === t ? 'primary' : 'secondary'}
            onClick={() => setSearchParams(t === 'all' ? {} : { type: t })}
          >
            {t}
          </Button>
        ))}
      </div>

      {active.isLoading && <LoadingState label="Loading samples..." />}
      {active.isError && (
        <ErrorState
          message={(active.error as Error).message}
          correlationId={(active.error as ApiClientError)?.correlationId}
          onRetry={() => void active.refetch()}
        />
      )}
      {!active.isLoading && !active.isError && filtered.length === 0 && (
        <EmptyState
          title="No samples in this filter"
          description="Switch workspace, reset the source type filter, or register a sample via the API."
          action={
            <Button size="sm" onClick={() => setSearchParams({})}>
              Reset Filter
            </Button>
          }
        />
      )}
      {!active.isLoading && !active.isError && filtered.length > 0 && (
        <DataTable
          data={filtered}
          columns={columns}
          pageSize={10}
          onRowClick={(s) => navigate(`/samples/${s.id}`, { state: { returnSearch: search } })}
        />
      )}
    </PageContainer>
  )
}

const SAMPLE_TABS = [
  { label: 'Summary', path: '' },
  { label: 'Taxonomy', path: 'taxonomy' },
  { label: 'AMR', path: 'amr' },
  { label: 'Variants', path: 'variants' },
  { label: 'Provenance', path: 'provenance' },
]

export function SampleDetailLayout() {
  const demoMode = useShellStore((s) => s.demoMode)
  const { sampleId = 'demo-sample-001' } = useParams()
  const location = useLocation()
  const returnSearch = (location.state as { returnSearch?: string } | null)?.returnSearch ?? ''

  const demoQuery = useQuery({
    queryKey: ['demo-sample', sampleId],
    queryFn: () => fetchDemoSample(sampleId),
    enabled: demoMode,
  })
  const liveQuery = useSampleQuery(sampleId)
  const sample: SampleView | undefined = demoMode
    ? demoQuery.data
    : liveQuery.data
      ? mapApiSample(liveQuery.data)
      : undefined

  return (
    <PageContainer
      title={`Sample Explorer · ${sample?.sampleCode ?? sampleId}`}
      description={
        sample
          ? `${sample.sourceType} · ${sample.locationLabel} · Checkpoint: ${sample.latestCheckpoint}${demoMode ? ' (DEMO DATA)' : ''}`
          : 'Loading sample metadata...'
      }
      breadcrumbs={[
        { label: 'StreamGuard', to: '/overview' },
        { label: 'Samples', to: `/samples${returnSearch}` },
        { label: sample?.sampleCode ?? sampleId },
      ]}
      actions={demoMode ? <SourceModeBadge mode="demo_data" /> : undefined}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-2">
        <div className="flex flex-wrap gap-1" role="tablist" aria-label="Sample sections">
          {SAMPLE_TABS.map((tab) => (
            <NavLink
              key={tab.label}
              end={tab.path === ''}
              to={tab.path}
              state={{ returnSearch }}
              className={({ isActive }) =>
                cn(
                  'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                  isActive
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-surface-muted text-foreground hover:opacity-80',
                )
              }
            >
              {tab.label}
            </NavLink>
          ))}
        </div>
        <Link
          to={`/samples${returnSearch}`}
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Samples</span>
        </Link>
      </div>
      <Outlet />
    </PageContainer>
  )
}

export function SampleSummaryTab() {
  const demoMode = useShellStore((s) => s.demoMode)
  const { sampleId = 'demo-sample-001' } = useParams()
  const demoQuery = useQuery({
    queryKey: ['demo-sample', sampleId],
    queryFn: () => fetchDemoSample(sampleId),
    enabled: demoMode,
  })
  const liveQuery = useSampleQuery(sampleId)
  const active = demoMode ? demoQuery : liveQuery
  const sample: SampleView | undefined = demoMode
    ? demoQuery.data
    : liveQuery.data
      ? mapApiSample(liveQuery.data)
      : undefined

  if (active.isLoading) return <LoadingState label="Loading sample summary..." />
  if (active.isError) {
    return (
      <ErrorState
        message={(active.error as Error).message}
        correlationId={(active.error as ApiClientError)?.correlationId}
        onRetry={() => void active.refetch()}
      />
    )
  }
  if (!sample) return <LoadingState label="Loading sample summary..." />

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <section className="rounded-xl border border-border bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold text-foreground">Sample Metadata</h2>
        <dl className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <dt className="text-muted-foreground">Sample Code</dt>
            <dd className="font-mono font-semibold">{sample.sampleCode}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Source Type</dt>
            <dd>{sample.sourceType}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Collection Date</dt>
            <dd className="font-mono">{sample.collectedAt}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Location (Coarsened)</dt>
            <dd>{sample.locationLabel}</dd>
          </div>
        </dl>
      </section>

      <section className="rounded-xl border border-border bg-surface p-4">
        <h2 className="mb-3 text-sm font-semibold text-foreground">Analysis Checkpoint</h2>
        <dl className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <dt className="text-muted-foreground">Total Reads</dt>
            <dd className="font-mono font-semibold tabular-nums">{sample.totalReads.toLocaleString()}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">QC Pass Rate</dt>
            <dd className="font-mono font-semibold tabular-nums">{sample.qcPassRatePct.toFixed(1)}%</dd>
          </div>
          <div className="col-span-2">
            <dt className="text-muted-foreground">Latest Checkpoint</dt>
            <dd className="font-mono">{sample.latestCheckpoint}</dd>
          </div>
        </dl>
      </section>
    </div>
  )
}

const TAXONOMY_COLUMNS: ColumnDef<DemoTaxonFinding, unknown>[] = [
  {
    accessorKey: 'taxonName',
    header: 'Taxon',
    cell: ({ row }) => <span className="text-xs font-medium text-foreground">{row.original.taxonName}</span>,
  },
  {
    accessorKey: 'supportedRank',
    header: 'Supported Rank',
    cell: ({ row }) => <Badge tone="neutral">{row.original.supportedRank}</Badge>,
  },
  {
    accessorKey: 'readCount',
    header: 'Classified Reads',
    cell: ({ row }) => (
      <span className="font-mono text-xs tabular-nums">{row.original.readCount.toLocaleString()}</span>
    ),
  },
  {
    accessorKey: 'classificationSharePct',
    header: 'Read Share (DEMO)',
    cell: ({ row }) => (
      <span className="font-mono text-xs tabular-nums">
        {row.original.classificationSharePct.toFixed(1)}%
      </span>
    ),
  },
  {
    accessorKey: 'ambiguityNote',
    header: 'Ambiguity & Evidence Note',
    cell: ({ row }) => <span className="text-xs text-muted-foreground">{row.original.ambiguityNote}</span>,
  },
  {
    accessorKey: 'databaseVersion',
    header: 'DB Version',
    cell: ({ row }) => <span className="font-mono text-xs">{row.original.databaseVersion}</span>,
  },
]

export function SampleTaxonomyTab() {
  const demoMode = useShellStore((s) => s.demoMode)
  const { sampleId = 'demo-sample-001' } = useParams()
  const [rankFilter, setRankFilter] = useState('all')

  const demoQuery = useQuery({
    queryKey: ['demo-taxonomy', sampleId],
    queryFn: () => fetchDemoTaxonomy(sampleId),
    enabled: demoMode,
  })
  const liveQuery = useSampleTaxonomyQuery(sampleId)
  const active = demoMode ? demoQuery : liveQuery

  if (active.isLoading) return <LoadingState label="Loading taxonomy..." />
  if (active.isError) {
    return (
      <ErrorState
        message={(active.error as Error).message}
        correlationId={(active.error as ApiClientError)?.correlationId}
        onRetry={() => void active.refetch()}
      />
    )
  }

  if (!demoMode && liveQuery.data && liveQuery.data.status !== 'available') {
    return (
      <EmptyState
        title={`Taxonomy: ${liveQuery.data.status.replace('_', ' ')}`}
        description={liveQuery.data.reason}
      />
    )
  }

  const allTaxa: DemoTaxonFinding[] = demoMode
    ? (demoQuery.data ?? [])
    : (liveQuery.data?.taxa ?? []).map((t, idx) => ({
        id: `${sampleId}-tax-${idx}`,
        sampleId,
        taxonName: t.taxon_name,
        supportedRank:
          t.rank === 'species' || t.rank === 'genus' || t.rank === 'family'
            ? t.rank
            : 'unclassified',
        readCount: t.read_count,
        classificationSharePct: (t.fraction_of_classified ?? 0) * 100,
        ambiguityNote: 'Kraken2 k-mer classification',
        databaseVersion: liveQuery.data?.database_release ?? 'unknown',
      }))

  const rows = allTaxa.filter((r) => rankFilter === 'all' || r.supportedRank === rankFilter)

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-info-border bg-info-surface px-4 py-2.5 text-xs text-info">
        <strong>Taxonomy Scope (DEMO DATA):</strong> Assignments reflect k-mer classification at the highest rank supported by evidence (species, genus, family, or unclassified), not independently validated abundance truth.
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted-foreground">Supported rank:</span>
        {(['all', 'species', 'genus', 'family', 'unclassified'] as const).map((rk) => (
          <Button
            key={rk}
            size="sm"
            variant={rankFilter === rk ? 'primary' : 'secondary'}
            onClick={() => setRankFilter(rk)}
          >
            {rk}
          </Button>
        ))}
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="No taxa match the selected rank filter"
          description="Reset the rank filter to view all classified and unclassified counts."
          action={<Button size="sm" onClick={() => setRankFilter('all')}>Reset Rank Filter</Button>}
        />
      ) : (
        <DataTable data={rows} columns={TAXONOMY_COLUMNS} pageSize={10} />
      )}
    </div>
  )
}

export function SampleAmrTab() {
  const demoMode = useShellStore((s) => s.demoMode)
  const { sampleId = 'demo-sample-001' } = useParams()
  const demoSampleQuery = useQuery({
    queryKey: ['demo-sample', sampleId],
    queryFn: () => fetchDemoSample(sampleId),
    enabled: demoMode,
  })
  const demoAmrQuery = useQuery({
    queryKey: ['demo-amr-sample', sampleId],
    queryFn: () => fetchDemoAmrFindings(sampleId),
    enabled: demoMode,
  })
  const liveSampleQuery = useSampleQuery(sampleId)
  const liveAmrQuery = useSampleAmrQuery(sampleId)

  const isLoading = demoMode
    ? demoSampleQuery.isLoading || demoAmrQuery.isLoading
    : liveSampleQuery.isLoading || liveAmrQuery.isLoading
  const activeError = demoMode
    ? demoSampleQuery.error ?? demoAmrQuery.error
    : liveSampleQuery.error ?? liveAmrQuery.error

  if (isLoading) return <LoadingState label="Loading sample AMR findings..." />
  if (activeError) {
    return (
      <ErrorState
        message={(activeError as Error).message}
        correlationId={(activeError as ApiClientError)?.correlationId}
        onRetry={() => {
          if (demoMode) {
            void demoSampleQuery.refetch()
            void demoAmrQuery.refetch()
          } else {
            void liveSampleQuery.refetch()
            void liveAmrQuery.refetch()
          }
        }}
      />
    )
  }

  if (demoMode && demoSampleQuery.data && !demoSampleQuery.data.stagesConfigured.amr) {
    return (
      <div className="rounded-xl border border-border bg-surface p-5">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              AMR Stage: Not configured / Not available
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              No AMR reference catalog or alignment adapter was configured for {demoSampleQuery.data.sampleCode}. This is an unassessed stage, not a negative AMR result.
            </p>
          </div>
        </div>
      </div>
    )
  }

  if (!demoMode && liveAmrQuery.data && liveAmrQuery.data.status !== 'available') {
    return (
      <EmptyState
        title={`AMR Stage: ${liveAmrQuery.data.status.replace('_', ' ')}`}
        description={liveAmrQuery.data.reason}
      />
    )
  }

  const findings = demoMode
    ? (demoAmrQuery.data ?? [])
    : (liveAmrQuery.data?.findings ?? []).map((f) =>
        mapApiAmrFinding(f, liveSampleQuery.data?.sample_code),
      )

  return <AmrFindingsView findings={findings} />
}

export function SampleVariantsTab() {
  return (
    <div className="rounded-xl border border-border bg-surface p-5">
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            Variants &amp; Strain Phasing: Not configured / Not available
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Variant calling and long-read strain phasing (e.g., Strainy) are not configured in this MVP build. Unavailable stages are shown explicitly rather than reporting zero variants.
          </p>
        </div>
      </div>
    </div>
  )
}

export function SampleProvenanceTab() {
  const { sampleId = 'demo-sample-001' } = useParams()
  const { data, isLoading } = useQuery({
    queryKey: ['demo-sample-provenance', sampleId],
    queryFn: () => fetchDemoSampleProvenance(sampleId),
  })

  if (isLoading) return <LoadingState label="Loading provenance..." />
  if (!data) {
    return (
      <EmptyState
        title="No provenance record in fixture"
        description="Provenance execution logs are not available for this demo sample."
      />
    )
  }

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-border bg-surface p-4 text-xs">
        <h2 className="mb-2 text-sm font-semibold text-foreground">Input &amp; Pipeline Provenance</h2>
        <div className="space-y-1">
          <div>
            <span className="text-muted-foreground">Input SHA-256: </span>
            <span className="break-all font-mono text-foreground">{data.inputSha256}</span>
          </div>
          <div>
            <span className="text-muted-foreground">Pipeline Version: </span>
            <span className="font-mono text-foreground">{data.pipelineVersion}</span>
          </div>
        </div>
      </section>

      <div className="overflow-x-auto rounded-xl border border-border bg-surface">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-border text-muted-foreground">
              <th className="px-4 py-2.5 font-semibold">Stage</th>
              <th className="px-4 py-2.5 font-semibold">Tool</th>
              <th className="px-4 py-2.5 font-semibold">Tool Version</th>
              <th className="px-4 py-2.5 font-semibold">Reference Release</th>
              <th className="px-4 py-2.5 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody>
            {data.executions.map((ex) => (
              <tr key={ex.id} className="border-b border-border last:border-none">
                <td className="px-4 py-2.5 font-medium">{ex.stage}</td>
                <td className="px-4 py-2.5 font-mono">{ex.toolName}</td>
                <td className="px-4 py-2.5 font-mono">{ex.toolVersion}</td>
                <td className="px-4 py-2.5 font-mono">{ex.referenceRelease}</td>
                <td className="px-4 py-2.5">
                  <StatusBadge status={ex.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
