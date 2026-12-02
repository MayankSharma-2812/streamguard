import { useQuery } from '@tanstack/react-query'
import type { ColumnDef } from '@tanstack/react-table'
import { DataTable } from '@/components/data-display/data-table'
import { SourceModeBadge } from '@/components/data-display/status-badges'
import { ErrorState, LoadingState } from '@/components/feedback/state-views'
import { PageContainer } from '@/components/layout/page-container'
import { Badge } from '@/components/ui/badge'
import type { ApiClientError } from '@/lib/api-client'
import { fetchDemoReferences, type DemoToolReference } from '@/lib/fixtures'
import { mapApiTool } from '@/lib/mappers'
import { useReferenceToolsQuery } from '@/lib/queries'
import { useShellStore } from '@/stores/shell-store'

const REFERENCE_COLUMNS: ColumnDef<DemoToolReference, unknown>[] = [
  {
    accessorKey: 'name',
    header: 'Tool / Database',
    cell: ({ row }) => <span className="font-mono text-xs font-semibold">{row.original.name}</span>,
  },
  {
    accessorKey: 'kind',
    header: 'Kind',
    cell: ({ row }) => <Badge tone="neutral">{row.original.kind}</Badge>,
  },
  {
    accessorKey: 'version',
    header: 'Version',
    cell: ({ row }) => <span className="font-mono text-xs">{row.original.version}</span>,
  },
  {
    accessorKey: 'availability',
    header: 'Availability',
    cell: ({ row }) => {
      const av = row.original.availability
      const tone = av === 'available' ? 'success' : av === 'unavailable' ? 'warning' : 'neutral'
      return <Badge tone={tone}>{av.replace('_', ' ')}</Badge>
    },
  },
  {
    accessorKey: 'referenceRelease',
    header: 'Reference Release',
    cell: ({ row }) => <span className="text-xs text-muted-foreground">{row.original.referenceRelease}</span>,
  },
  {
    accessorKey: 'checksum',
    header: 'Checksum',
    cell: ({ row }) => <span className="font-mono text-xs">{row.original.checksum}</span>,
  },
  {
    accessorKey: 'validationDate',
    header: 'Validation Date',
    cell: ({ row }) => <span className="font-mono text-xs">{row.original.validationDate}</span>,
  },
]

export function ReferencesPage() {
  const demoMode = useShellStore((s) => s.demoMode)
  const demoQuery = useQuery({
    queryKey: ['demo-references'],
    queryFn: fetchDemoReferences,
    enabled: demoMode,
  })
  const liveQuery = useReferenceToolsQuery()

  const active = demoMode ? demoQuery : liveQuery
  const rows: DemoToolReference[] | undefined = demoMode
    ? demoQuery.data
    : liveQuery.data?.map(mapApiTool)

  return (
    <PageContainer
      title="Reference Databases & Tools"
      description="Inspect configured bioinformatics binaries, pinned reference releases, checksums, and validation dates."
      breadcrumbs={[{ label: 'StreamGuard', to: '/overview' }, { label: 'References & Tools' }]}
      actions={demoMode ? <SourceModeBadge mode="demo_data" /> : undefined}
    >
      <div className="rounded-xl border border-info-border bg-info-surface px-4 py-2.5 text-xs text-info">
        <strong>Governance Policy:</strong> Large bioinformatics databases (Kraken2, CARD, AMRFinderPlus) are never downloaded automatically. Missing binaries fail transparently.
      </div>

      {active.isLoading && <LoadingState label="Loading tool & reference status..." />}
      {active.isError && (
        <ErrorState
          message={(active.error as Error).message}
          correlationId={(active.error as ApiClientError)?.correlationId}
          onRetry={() => void active.refetch()}
        />
      )}
      {rows && <DataTable data={rows} columns={REFERENCE_COLUMNS} pageSize={10} />}
    </PageContainer>
  )
}
