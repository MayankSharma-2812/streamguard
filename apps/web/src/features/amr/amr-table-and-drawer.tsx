import type { ColumnDef } from '@tanstack/react-table'
import { Search } from 'lucide-react'
import { useState } from 'react'
import { DataTable } from '@/components/data-display/data-table'
import { DetailDrawer } from '@/components/data-display/detail-drawer'
import { EvidenceStateBadge } from '@/components/data-display/status-badges'
import { EmptyState } from '@/components/feedback/state-views'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { AmrFindingViewItem } from '@/lib/mappers'

const HOST_LINKAGE_LABEL: Record<AmrFindingViewItem['hostLinkageStatus'], string> = {
  unlinked: 'Unlinked (co-occurrence only)',
  contig_linked: 'Contig-linked',
  isolate_confirmed: 'Isolate-confirmed',
}

export function AmrFindingsView({
  findings,
  showSampleColumn = false,
}: {
  findings: AmrFindingViewItem[]
  showSampleColumn?: boolean
}) {
  const [searchText, setSearchText] = useState('')
  const [stateFilter, setStateFilter] = useState<string>('all')
  const [linkageFilter, setLinkageFilter] = useState<string>('all')
  const [selected, setSelected] = useState<AmrFindingViewItem | null>(null)

  const filtered = findings.filter((f) => {
    const q = searchText.trim().toLowerCase()
    const matchesSearch =
      !q ||
      f.geneName.toLowerCase().includes(q) ||
      f.accession.toLowerCase().includes(q) ||
      f.resistanceClass.toLowerCase().includes(q)
    const matchesState = stateFilter === 'all' || f.evidenceState === stateFilter
    const matchesLinkage = linkageFilter === 'all' || f.hostLinkageStatus === linkageFilter
    return matchesSearch && matchesState && matchesLinkage
  })

  const columns: ColumnDef<AmrFindingViewItem, unknown>[] = [
    ...(showSampleColumn
      ? [
          {
            accessorKey: 'sampleCode',
            header: 'Sample',
            cell: ({ row }: { row: { original: AmrFindingViewItem } }) => (
              <span className="font-mono text-xs">{row.original.sampleCode}</span>
            ),
          } satisfies ColumnDef<AmrFindingViewItem, unknown>,
        ]
      : []),
    {
      accessorKey: 'geneName',
      header: 'Gene / Marker',
      cell: ({ row }) => (
        <span className="font-mono text-xs font-semibold text-foreground">
          {row.original.geneName}
        </span>
      ),
    },
    {
      accessorKey: 'accession',
      header: 'Accession',
      cell: ({ row }) => (
        <span className="block max-w-44 break-all font-mono text-xs text-muted-foreground">
          {row.original.accession}
        </span>
      ),
    },
    {
      accessorKey: 'resistanceClass',
      header: 'Class / Mechanism',
      cell: ({ row }) => (
        <div className="text-xs">
          <div className="font-medium text-foreground">{row.original.resistanceClass}</div>
          <div className="text-[11px] text-muted-foreground">{row.original.mechanism}</div>
        </div>
      ),
    },
    {
      accessorKey: 'evidenceState',
      header: 'Evidence State',
      cell: ({ row }) => <EvidenceStateBadge state={row.original.evidenceState} />,
    },
    {
      accessorKey: 'identityPct',
      header: 'Identity',
      cell: ({ row }) => (
        <span className="font-mono text-xs tabular-nums">{row.original.identityPct.toFixed(1)}%</span>
      ),
    },
    {
      accessorKey: 'alignedCoveragePct',
      header: 'Aligned Cov.',
      cell: ({ row }) => (
        <span className="font-mono text-xs tabular-nums">
          {row.original.alignedCoveragePct.toFixed(1)}%
        </span>
      ),
    },
    {
      accessorKey: 'supportingReads',
      header: 'Reads',
      cell: ({ row }) => (
        <span className="font-mono text-xs tabular-nums">{row.original.supportingReads}</span>
      ),
    },
    {
      accessorKey: 'evidenceLevel',
      header: 'Level',
      cell: ({ row }) => <Badge tone="neutral">{row.original.evidenceLevel}</Badge>,
    },
    {
      accessorKey: 'hostLinkageStatus',
      header: 'Host Linkage',
      cell: ({ row }) => (
        <Badge tone="warning">{HOST_LINKAGE_LABEL[row.original.hostLinkageStatus]}</Badge>
      ),
    },
    {
      accessorKey: 'databaseVersion',
      header: 'Tool / DB',
      cell: ({ row }) => (
        <div className="font-mono text-[11px] text-muted-foreground">
          <div>{row.original.toolVersion}</div>
          <div>{row.original.databaseVersion}</div>
        </div>
      ),
    },
    {
      accessorKey: 'checkpoint',
      header: 'Checkpoint',
      cell: ({ row }) => <span className="font-mono text-xs">{row.original.checkpoint}</span>,
    },
  ]

  return (
    <div className="space-y-4">
      <div
        role="note"
        className="rounded-xl border border-warning-border bg-warning-surface px-4 py-2.5 text-xs text-warning"
      >
        <strong>Scientific boundaries (DEMO DATA):</strong> Sequence detection is not proof of expressed phenotypic resistance. Sample-level co-occurrence does not prove host-gene linkage.
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface p-3">
        <div className="relative min-w-52 flex-1">
          <Search
            className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Filter gene, accession, or drug class..."
            aria-label="Filter AMR findings"
            className="h-8 w-full rounded-md border border-border bg-background pr-3 pl-8 text-xs text-foreground placeholder:text-muted-foreground"
          />
        </div>

        <div className="flex items-center gap-1.5">
          <label htmlFor="amr-state-filter" className="text-xs text-muted-foreground">
            State:
          </label>
          <select
            id="amr-state-filter"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            className="h-8 rounded-md border border-border bg-background px-2 text-xs text-foreground"
          >
            <option value="all">All</option>
            <option value="observed">Observed</option>
            <option value="candidate">Candidate</option>
            <option value="supported">Supported</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <label htmlFor="amr-linkage-filter" className="text-xs text-muted-foreground">
            Host linkage:
          </label>
          <select
            id="amr-linkage-filter"
            value={linkageFilter}
            onChange={(e) => setLinkageFilter(e.target.value)}
            className="h-8 rounded-md border border-border bg-background px-2 text-xs text-foreground"
          >
            <option value="all">All</option>
            <option value="unlinked">Unlinked</option>
            <option value="contig_linked">Contig-linked</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No AMR markers match the current filters"
          description="No candidate markers matched your filter criteria in the analyzed DEMO reads. This does not prove biological absence."
          action={
            <Button
              size="sm"
              onClick={() => {
                setSearchText('')
                setStateFilter('all')
                setLinkageFilter('all')
              }}
            >
              Reset AMR Filters
            </Button>
          }
        />
      ) : (
        <DataTable
          data={filtered}
          columns={columns}
          pageSize={10}
          onRowClick={(finding) => setSelected(finding)}
        />
      )}

      <DetailDrawer
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected ? `AMR Evidence · ${selected.geneName}` : 'AMR Evidence'}
        subtitle={selected ? `${selected.accession} · Sample ${selected.sampleCode}` : undefined}
      >
        {selected && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <EvidenceStateBadge state={selected.evidenceState} />
              <Badge tone="neutral">Level: {selected.evidenceLevel}</Badge>
              <Badge tone="warning">{HOST_LINKAGE_LABEL[selected.hostLinkageStatus]}</Badge>
            </div>

            <div className="rounded-lg border border-border bg-surface-muted p-3 text-xs">
              <div className="font-semibold text-foreground">Plain-Language Interpretation</div>
              <p className="mt-1 text-muted-foreground">
                Sequence alignment evidence for <span className="font-mono text-foreground">{selected.geneName}</span> ({selected.resistanceClass}) was observed at {selected.identityPct.toFixed(1)}% identity over {selected.alignedCoveragePct.toFixed(1)}% reference coverage. Gene presence alone does not prove expressed phenotypic resistance.
              </p>
            </div>

            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <dt className="text-muted-foreground">Supporting Reads</dt>
                <dd className="font-mono font-semibold tabular-nums">{selected.supportingReads}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Checkpoint</dt>
                <dd className="font-mono font-semibold">{selected.checkpoint}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Tool Version</dt>
                <dd className="break-all font-mono">{selected.toolVersion}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Database Release</dt>
                <dd className="break-all font-mono">{selected.databaseVersion}</dd>
              </div>
            </dl>

            <div className="space-y-1.5 text-xs">
              <div className="font-semibold text-foreground">Host Linkage Assessment</div>
              <p className="text-muted-foreground">{selected.hostLinkageNote}</p>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="font-semibold text-foreground">Missing / Contradictory Evidence</div>
              <p className="text-muted-foreground">{selected.missingOrContradictoryNote}</p>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="font-semibold text-foreground">Supporting Read Identifiers (DEMO)</div>
              <ul className="space-y-1 rounded-lg border border-border bg-background p-2.5 font-mono text-[11px]">
                {selected.supportingReadIds.map((rid) => (
                  <li key={rid} className="break-all text-foreground">
                    {rid}
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </DetailDrawer>
    </div>
  )
}
