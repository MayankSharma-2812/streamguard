import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { EvidenceStateBadge, SourceModeBadge } from '@/components/data-display/status-badges'
import { LoadingState } from '@/components/feedback/state-views'
import { PageContainer } from '@/components/layout/page-container'
import { Button } from '@/components/ui/button'
import { fetchDemoAlerts } from '@/lib/fixtures'

export function AlertsListPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const stateFilter = searchParams.get('state') ?? 'all'
  const { search } = useLocation()

  const { data, isLoading } = useQuery({
    queryKey: ['demo-alerts'],
    queryFn: fetchDemoAlerts,
  })

  const filtered = (data ?? []).filter((a) => stateFilter === 'all' || a.evidenceState === stateFilter)

  return (
    <PageContainer
      title="Alerts & Evidence"
      description="Evidence states are kept strictly separate from operational severity and acknowledgement (DEMO DATA)."
      breadcrumbs={[{ label: 'StreamGuard', to: '/overview' }, { label: 'Alerts & Evidence' }]}
      actions={<SourceModeBadge mode="demo_data" />}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground">Evidence state:</span>
        {(['all', 'observed', 'candidate'] as const).map((st) => (
          <Button
            key={st}
            size="sm"
            variant={stateFilter === st ? 'primary' : 'secondary'}
            onClick={() => setSearchParams(st === 'all' ? {} : { state: st })}
          >
            {st}
          </Button>
        ))}
      </div>

      {isLoading && <LoadingState label="Loading demo alerts..." />}
      {!isLoading && (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-muted-foreground">
                <th className="px-4 py-2.5 font-semibold">Finding</th>
                <th className="px-4 py-2.5 font-semibold">Sample</th>
                <th className="px-4 py-2.5 font-semibold">Evidence State</th>
                <th className="px-4 py-2.5 font-semibold">Severity</th>
                <th className="px-4 py-2.5 font-semibold">Ack</th>
                <th className="px-4 py-2.5 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((alert) => (
                <tr key={alert.id} className="border-b border-border last:border-none">
                  <td className="px-4 py-2.5 text-xs font-medium">{alert.title}</td>
                  <td className="px-4 py-2.5 font-mono text-xs">{alert.sampleCode}</td>
                  <td className="px-4 py-2.5">
                    <EvidenceStateBadge state={alert.evidenceState} />
                  </td>
                  <td className="px-4 py-2.5 text-xs capitalize">{alert.severity}</td>
                  <td className="px-4 py-2.5 text-xs capitalize">{alert.acknowledgement}</td>
                  <td className="px-4 py-2.5">
                    <Link
                      to={`/alerts/${alert.id}`}
                      state={{ returnSearch: search }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      <span>Inspect Evidence</span>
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

export function AlertDetailPage() {
  const { alertId } = useParams()
  const location = useLocation()
  const returnSearch = (location.state as { returnSearch?: string } | null)?.returnSearch ?? ''

  return (
    <PageContainer
      title={`Alert Evidence · ${alertId}`}
      description="Evidence detail shell (DEMO DATA fixture). Full alignment & policy breakdown arrives in Prompt 05."
      breadcrumbs={[
        { label: 'StreamGuard', to: '/overview' },
        { label: 'Alerts & Evidence', to: `/alerts${returnSearch}` },
        { label: alertId ?? 'Alert' },
      ]}
      actions={<EvidenceStateBadge state="candidate" />}
    >
      <div className="rounded-xl border border-border bg-surface p-5">
        <Link
          to={`/alerts${returnSearch}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Alerts (preserves filter)</span>
        </Link>
      </div>
    </PageContainer>
  )
}
