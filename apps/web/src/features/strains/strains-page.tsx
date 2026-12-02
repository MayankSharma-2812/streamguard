import { AlertCircle, ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { StatusBadge } from '@/components/data-display/status-badges'
import { PageContainer } from '@/components/layout/page-container'

export function StrainsAnalysisPage() {
  return (
    <PageContainer
      title="Strain Analysis"
      description="Long-read variant observations, haplotype linkage, and strain-level evidence."
      breadcrumbs={[{ label: 'StreamGuard', to: '/overview' }, { label: 'Strain Analysis' }]}
      actions={<StatusBadge status="not_assessed" />}
    >
      <section className="rounded-xl border border-border bg-surface p-5">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
          <div className="space-y-2">
            <h2 className="text-sm font-semibold text-foreground">
              Strain &amp; Variant Pipeline: Not configured / Not available
            </h2>
            <p className="text-sm text-muted-foreground">
              No validated variant calling or long-read strain phasing pipeline (such as de novo metagenomic assembly + Strainy) is configured in this MVP build. Strain proportions and haplotype estimates are omitted rather than fabricated.
            </p>
            <div className="pt-1">
              <Link
                to="/references"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
              >
                <span>Inspect configured tools &amp; references</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-border bg-surface p-5">
        <h2 className="mb-2 text-sm font-semibold text-foreground">
          Planned Evidence Dimensions (When Configured in Prompt 14)
        </h2>
        <div className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-lg border border-border bg-surface-muted p-3">
            <div className="font-semibold text-foreground">Variant Frequency &amp; Coverage</div>
            <p className="mt-1 text-muted-foreground">
              Position, reference/alternate alleles, depth, strand support, and callability filters.
            </p>
          </div>
          <div className="rounded-lg border border-border bg-surface-muted p-3">
            <div className="font-semibold text-foreground">Haplotype Linkage</div>
            <p className="mt-1 text-muted-foreground">
              Long-read variant co-occurrence and assembly graph phasing (Strainy offline/periodic stage).
            </p>
          </div>
          <div className="rounded-lg border border-border bg-surface-muted p-3">
            <div className="font-semibold text-foreground">Uncertainty &amp; Provenance</div>
            <p className="mt-1 text-muted-foreground">
              Abundance intervals only when method-supported, with tool version and known limitations.
            </p>
          </div>
        </div>
      </section>
    </PageContainer>
  )
}
