import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { SourceModeBadge, StatusBadge } from '@/components/data-display/status-badges'
import { PageContainer } from '@/components/layout/page-container'
import { Button } from '@/components/ui/button'

export function OverviewPage() {
  return (
    <PageContainer
      title="Overview"
      description="Precision research console for incremental Nanopore metagenomic analysis and AMR evidence tracking."
      breadcrumbs={[{ label: 'StreamGuard' }, { label: 'Overview' }]}
      actions={
        <Button
          variant="primary"
          disabled
          title="Run creation is disabled until the FastAPI backend is connected (Prompt 07+)"
        >
          + New Run (Backend Required)
        </Button>
      }
    >
      {/* Operational Status Strip (No fabricated live numbers) */}
      <section aria-label="Workspace status summary" className="grid grid-cols-2 rounded-xl border border-border bg-surface sm:grid-cols-4">
        <div className="border-b border-r border-border p-3.5 sm:border-b-0">
          <div className="text-xs text-muted-foreground">Active Runs</div>
          <div className="mt-1 font-mono text-base font-semibold tabular-nums">—</div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">API disconnected</div>
        </div>
        <div className="border-b border-border p-3.5 sm:border-b-0 sm:border-r">
          <div className="text-xs text-muted-foreground">Reads Processed</div>
          <div className="mt-1 font-mono text-base font-semibold tabular-nums">—</div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">Awaiting ingestion</div>
        </div>
        <div className="border-r border-border p-3.5">
          <div className="text-xs text-muted-foreground">Workers Healthy</div>
          <div className="mt-1 font-mono text-base font-semibold tabular-nums">0 / 0</div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">Not configured</div>
        </div>
        <div className="p-3.5">
          <div className="text-xs text-muted-foreground">Open Evidence Alerts</div>
          <div className="mt-1 font-mono text-base font-semibold tabular-nums">—</div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">No active policy</div>
        </div>
      </section>

      {/* Onboarding & Source-Mode Legend */}
      <div className="grid gap-4 lg:grid-cols-3">
        <section className="rounded-xl border border-border bg-surface p-4 lg:col-span-2">
          <h2 className="text-sm font-semibold text-foreground">Workspace Onboarding</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            This is the UI foundation shell (Prompt 01). All 9 console sections are navigable via the sidebar.
            Sample data, charts, and live SSE run monitoring will be connected in subsequent vertical-slice PRs.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              to="/runs"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs font-medium text-foreground hover:border-primary"
            >
              <span>Inspect Live Runs shell</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link
              to="/references"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs font-medium text-foreground hover:border-primary"
            >
              <span>Review Reference Tools shell</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </section>

        <section className="rounded-xl border border-border bg-surface p-4">
          <h2 className="text-sm font-semibold text-foreground">Source Mode &amp; State Semantics</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            StreamGuard keeps synthetic demo data, simulated FASTQ replay, and real file/device inputs visually distinct.
          </p>
          <div className="mt-3 flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs">
              <SourceModeBadge mode="demo_data" />
              <span className="text-muted-foreground">Static UI fixtures</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <SourceModeBadge mode="simulated_replay" />
              <span className="text-muted-foreground">Chunked FASTQ replay</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <StatusBadge status="candidate" />
              <span className="text-muted-foreground">Needs review</span>
            </div>
          </div>
        </section>
      </div>
    </PageContainer>
  )
}
