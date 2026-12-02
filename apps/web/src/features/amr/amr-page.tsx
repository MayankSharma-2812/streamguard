import { useQuery } from '@tanstack/react-query'
import { SourceModeBadge } from '@/components/data-display/status-badges'
import { ErrorState, LoadingState } from '@/components/feedback/state-views'
import { PageContainer } from '@/components/layout/page-container'
import { AmrFindingsView } from '@/features/amr/amr-table-and-drawer'
import { fetchDemoAmrFindings } from '@/lib/fixtures'

export function AmRAnalysisPage() {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['demo-amr-all'],
    queryFn: () => fetchDemoAmrFindings(),
  })

  return (
    <PageContainer
      title="AMR Analysis"
      description="Cross-sample antimicrobial resistance sequence evidence (DEMO DATA fixtures)."
      breadcrumbs={[{ label: 'StreamGuard', to: '/overview' }, { label: 'AMR Analysis' }]}
      actions={<SourceModeBadge mode="demo_data" />}
    >
      {isLoading && <LoadingState label="Loading AMR findings..." />}
      {isError && (
        <ErrorState message={(error as Error).message} onRetry={() => void refetch()} />
      )}
      {data && <AmrFindingsView findings={data} showSampleColumn />}
    </PageContainer>
  )
}
