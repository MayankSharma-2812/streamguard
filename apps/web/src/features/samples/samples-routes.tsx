import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Link, NavLink, Outlet, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { SourceModeBadge } from '@/components/data-display/status-badges'
import { EmptyState, LoadingState } from '@/components/feedback/state-views'
import { PageContainer } from '@/components/layout/page-container'
import { Button } from '@/components/ui/button'
import { fetchDemoSamples } from '@/lib/fixtures'
import { cn } from '@/lib/utils'
import { useShellStore } from '@/stores/shell-store'

export function SamplesListPage() {
  const selectedWorkspace = useShellStore((s) => s.selectedWorkspace)
  const [searchParams, setSearchParams] = useSearchParams()
  const typeFilter = searchParams.get('type') ?? 'all'
  const { search } = useLocation()

  const { data, isLoading } = useQuery({
    queryKey: ['demo-samples', selectedWorkspace],
    queryFn: () => fetchDemoSamples(selectedWorkspace),
  })

  const filtered = (data ?? []).filter((s) => typeFilter === 'all' || s.sourceType === typeFilter)

  return (
    <PageContainer
      title="Samples"
      description={`Registered biological samples in workspace "${selectedWorkspace}" (DEMO DATA fixtures).`}
      breadcrumbs={[{ label: 'StreamGuard', to: '/overview' }, { label: 'Samples' }]}
      actions={<SourceModeBadge mode="demo_data" />}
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

      {isLoading && <LoadingState label="Loading demo samples..." />}
      {!isLoading && filtered.length === 0 && (
        <EmptyState
          title="No samples in this filter"
          description="Switch workspace or reset the source type filter."
          action={
            <Button size="sm" onClick={() => setSearchParams({})}>
              Reset Filter
            </Button>
          }
        />
      )}
      {!isLoading && filtered.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-muted-foreground">
                <th className="px-4 py-2.5 font-semibold">Sample Code</th>
                <th className="px-4 py-2.5 font-semibold">Source Type</th>
                <th className="px-4 py-2.5 font-semibold">Workspace</th>
                <th className="px-4 py-2.5 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((sample) => (
                <tr key={sample.id} className="border-b border-border last:border-none">
                  <td className="px-4 py-2.5 font-mono text-xs">{sample.sampleCode}</td>
                  <td className="px-4 py-2.5 text-xs">{sample.sourceType}</td>
                  <td className="px-4 py-2.5 font-mono text-xs">{sample.workspace}</td>
                  <td className="px-4 py-2.5">
                    <Link
                      to={`/samples/${sample.id}`}
                      state={{ returnSearch: search }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      <span>Explore Sample</span>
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

const SAMPLE_TABS = [
  { label: 'Summary', path: '' },
  { label: 'Taxonomy', path: 'taxonomy' },
  { label: 'AMR', path: 'amr' },
  { label: 'Variants', path: 'variants' },
  { label: 'Provenance', path: 'provenance' },
]

export function SampleDetailLayout() {
  const { sampleId } = useParams()
  const location = useLocation()
  const returnSearch = (location.state as { returnSearch?: string } | null)?.returnSearch ?? ''

  return (
    <PageContainer
      title={`Sample Explorer · ${sampleId}`}
      description="Accumulated evidence shell for a single sample (DEMO DATA fixture)."
      breadcrumbs={[
        { label: 'StreamGuard', to: '/overview' },
        { label: 'Samples', to: `/samples${returnSearch}` },
        { label: sampleId ?? 'Sample' },
      ]}
      actions={<SourceModeBadge mode="demo_data" />}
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

export function SampleTabShell({ tabName }: { tabName: string }) {
  return (
    <div className="rounded-xl border border-border bg-surface p-5 text-sm text-muted-foreground">
      <strong className="text-foreground">{tabName}</strong> tab shell — detailed tables and provenance blocks arrive in Prompt 04.
    </div>
  )
}
