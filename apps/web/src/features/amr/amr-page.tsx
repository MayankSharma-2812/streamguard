import { useQuery } from '@tanstack/react-query'
import { SourceModeBadge } from '@/components/data-display/status-badges'
import { EmptyState, ErrorState, LoadingState } from '@/components/feedback/state-views'
import { PageContainer } from '@/components/layout/page-container'
import { AmrFindingsView } from '@/features/amr/amr-table-and-drawer'
import type { ApiClientError } from '@/lib/api-client'
import { fetchDemoAmrFindings } from '@/lib/fixtures'
import { mapApiAmrFinding } from '@/lib/mappers'
import { useAllSamplesQuery, useSampleAmrQuery } from '@/lib/queries'
import { useShellStore } from '@/stores/shell-store'

export function AmRAnalysisPage() {
  const demoMode = useShellStore((s) => s.demoMode)
  const demoQuery = useQuery({
    queryKey: ['demo-amr-all'],
    queryFn: () => fetchDemoAmrFindings(),
    enabled: demoMode,
  })
  const samplesQuery = useAllSamplesQuery()
  const firstSample = samplesQuery.data?.[0]
  const liveAmrQuery = useSampleAmrQuery(firstSample?.id)

  const isLoading = demoMode
    ? demoQuery.isLoading
    : samplesQuery.isLoading || (Boolean(firstSample) && liveAmrQuery.isLoading)
  const activeError = demoMode
    ? demoQuery.error
    : samplesQuery.error ?? liveAmrQuery.error

  const findings = demoMode
    ? demoQuery.data
    : liveAmrQuery.data?.findings.map((f) => mapApiAmrFinding(f, firstSample?.sample_code))

  return (
    <PageContainer
      title="AMR Analysis"
      description={
        demoMode
          ? 'Cross-sample antimicrobial resistance sequence evidence (DEMO DATA fixtures).'
          : 'Antimicrobial resistance sequence evidence from live API.'
      }
      breadcrumbs={[{ label: 'StreamGuard', to: '/overview' }, { label: 'AMR Analysis' }]}
      actions={demoMode ? <SourceModeBadge mode="demo_data" /> : undefined}
    >
      {isLoading && <LoadingState label="Loading AMR findings..." />}
      {activeError && (
        <ErrorState
          message={(activeError as Error).message}
          correlationId={(activeError as ApiClientError)?.correlationId}
          onRetry={() => {
            if (demoMode) {
              void demoQuery.refetch()
            } else {
              void samplesQuery.refetch()
              void liveAmrQuery.refetch()
            }
          }}
        />
      )}
      {!isLoading && !activeError && !demoMode && !firstSample && (
        <EmptyState
          title="No samples registered"
          description="Register a project and sample via the API to inspect AMR sequence evidence."
        />
      )}
      {!isLoading && !activeError && !demoMode && liveAmrQuery.data && liveAmrQuery.data.status !== 'available' && (
        <EmptyState
          title={`AMR Stage: ${liveAmrQuery.data.status.replace('_', ' ')}`}
          description={liveAmrQuery.data.reason}
        />
      )}
      {findings && findings.length > 0 && <AmrFindingsView findings={findings} showSampleColumn />}
    </PageContainer>
  )
}
