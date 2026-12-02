import { Info } from 'lucide-react'
import { StatusBadge } from '@/components/data-display/status-badges'
import { PageContainer } from '@/components/layout/page-container'

interface RouteShellPageProps {
  title: string
  description: string
  plannedPrompt: string
  boundaryNote: string
}

export function RouteShellPage({
  title,
  description,
  plannedPrompt,
  boundaryNote,
}: RouteShellPageProps) {
  return (
    <PageContainer
      title={title}
      description={description}
      breadcrumbs={[{ label: 'StreamGuard', to: '/overview' }, { label: title }]}
      actions={<StatusBadge status="not_assessed" />}
    >
      <section className="rounded-xl border border-border bg-surface p-5">
        <div className="flex items-start gap-3">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-info" aria-hidden="true" />
          <div className="space-y-1.5">
            <h2 className="text-sm font-semibold text-foreground">
              Placeholder Route Shell ({plannedPrompt})
            </h2>
            <p className="text-sm text-muted-foreground">{boundaryNote}</p>
          </div>
        </div>
      </section>
    </PageContainer>
  )
}
