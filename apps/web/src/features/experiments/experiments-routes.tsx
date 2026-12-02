import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { SourceModeBadge, StatusBadge } from '@/components/data-display/status-badges'
import { LoadingState } from '@/components/feedback/state-views'
import { PageContainer } from '@/components/layout/page-container'
import { fetchDemoExperiments } from '@/lib/fixtures'

export function ExperimentsListPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['demo-experiments'],
    queryFn: fetchDemoExperiments,
  })

  return (
    <PageContainer
      title="Experiments & Benchmarking"
      description="Compare incremental replay checkpoints against full-run baselines (DEMO DATA fixtures)."
      breadcrumbs={[{ label: 'StreamGuard', to: '/overview' }, { label: 'Experiments' }]}
      actions={<SourceModeBadge mode="demo_data" />}
    >
      {isLoading && <LoadingState label="Loading demo experiments..." />}
      {!isLoading && (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-muted-foreground">
                <th className="px-4 py-2.5 font-semibold">Experiment</th>
                <th className="px-4 py-2.5 font-semibold">Dataset Ref</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
                <th className="px-4 py-2.5 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody>
              {(data ?? []).map((exp) => (
                <tr key={exp.id} className="border-b border-border last:border-none">
                  <td className="px-4 py-2.5 text-xs font-medium">{exp.name}</td>
                  <td className="px-4 py-2.5 font-mono text-xs">{exp.datasetRef}</td>
                  <td className="px-4 py-2.5">
                    <StatusBadge status={exp.status} />
                  </td>
                  <td className="px-4 py-2.5">
                    <Link
                      to={`/experiments/${exp.id}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      <span>Open Experiment</span>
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

export function ExperimentDetailPage() {
  const { experimentId } = useParams()
  return (
    <PageContainer
      title={`Experiment · ${experimentId}`}
      description="Benchmark detail shell (DEMO DATA fixture). Checkpoint curves and exports arrive in Prompt 06."
      breadcrumbs={[
        { label: 'StreamGuard', to: '/overview' },
        { label: 'Experiments', to: '/experiments' },
        { label: experimentId ?? 'Experiment' },
      ]}
      actions={<StatusBadge status="not_assessed" />}
    >
      <div className="rounded-xl border border-border bg-surface p-5">
        <Link
          to="/experiments"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Experiments</span>
        </Link>
      </div>
    </PageContainer>
  )
}
