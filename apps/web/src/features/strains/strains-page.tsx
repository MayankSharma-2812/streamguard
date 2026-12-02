import { AlertCircle, ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { StatusBadge } from '@/components/data-display/status-badges'
import { ErrorState, LoadingState } from '@/components/feedback/state-views'
import { PageContainer } from '@/components/layout/page-container'
import { Badge } from '@/components/ui/badge'
import type { ApiClientError } from '@/lib/api-client'
import { useAllSamplesQuery, useSampleStrainsQuery, useSampleVariantsQuery } from '@/lib/queries'
import { useShellStore } from '@/stores/shell-store'

export function StrainsAnalysisPage() {
  const demoMode = useShellStore((s) => s.demoMode)
  const samplesQuery = useAllSamplesQuery()
  const firstSampleId = samplesQuery.data?.[0]?.id
  const variantsQuery = useSampleVariantsQuery(firstSampleId)
  const strainsQuery = useSampleStrainsQuery(firstSampleId)

  const isLoading = !demoMode && (samplesQuery.isLoading || variantsQuery.isLoading || strainsQuery.isLoading)
  const activeError = !demoMode
    ? samplesQuery.error ?? variantsQuery.error ?? strainsQuery.error
    : null

  return (
    <PageContainer
      title="Strain Analysis"
      description="Long-read variant observations, haplotype linkage, and offline assembly-based strain refinement."
      breadcrumbs={[{ label: 'StreamGuard', to: '/overview' }, { label: 'Strain Analysis' }]}
      actions={
        <StatusBadge
          status={
            strainsQuery.data?.status === 'available' || variantsQuery.data?.status === 'available'
              ? 'healthy'
              : 'not_assessed'
          }
        />
      }
    >
      {isLoading && <LoadingState label="Loading variant and strain status..." />}
      {activeError && (
        <ErrorState
          message={(activeError as Error).message}
          correlationId={(activeError as ApiClientError)?.correlationId}
          onRetry={() => {
            void samplesQuery.refetch()
            void variantsQuery.refetch()
            void strainsQuery.refetch()
          }}
        />
      )}

      {!isLoading && !activeError && (
        <>
          <section className="rounded-xl border border-border bg-surface p-5">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
              <div className="space-y-2">
                <h2 className="text-sm font-semibold text-foreground">
                  {strainsQuery.data?.status === 'available'
                    ? 'Offline Assembly-Based Strain Refinement Available'
                    : 'Strain & Variant Pipeline: Not configured / Not available'}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {strainsQuery.data?.reason ??
                    'No validated variant calling or long-read strain phasing pipeline (such as de novo metagenomic assembly + Strainy) is configured for this sample. Strain proportions and haplotype estimates are omitted rather than fabricated.'}
                </p>
                {variantsQuery.data && (
                  <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                    <Badge tone="neutral">Variants: {variantsQuery.data.status}</Badge>
                    <Badge tone="neutral">
                      Observations: {variantsQuery.data.variants.length}
                    </Badge>
                  </div>
                )}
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

          {variantsQuery.data && variantsQuery.data.variants.length > 0 && (
            <section className="rounded-xl border border-border bg-surface p-5">
              <h2 className="mb-3 text-sm font-semibold text-foreground">
                Per-Position Variant Observations
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="py-2 pr-3">Reference</th>
                      <th className="py-2 pr-3">Pos</th>
                      <th className="py-2 pr-3">Alleles</th>
                      <th className="py-2 pr-3">Depth</th>
                      <th className="py-2 pr-3">AF</th>
                      <th className="py-2 pr-3">Callability</th>
                      <th className="py-2 pr-3">Filter</th>
                    </tr>
                  </thead>
                  <tbody>
                    {variantsQuery.data.variants.map((v) => (
                      <tr key={v.id} className="border-b border-border/60">
                        <td className="py-2 pr-3 font-mono">{v.reference_accession}</td>
                        <td className="py-2 pr-3 font-mono">{v.position}</td>
                        <td className="py-2 pr-3 font-mono">
                          {v.ref_allele}&gt;{v.alt_allele}
                        </td>
                        <td className="py-2 pr-3 font-mono">{v.depth}</td>
                        <td className="py-2 pr-3 font-mono">
                          {v.allele_frequency !== null ? v.allele_frequency.toFixed(3) : 'Uncallable'}
                        </td>
                        <td className="py-2 pr-3">{v.callability_status}</td>
                        <td className="py-2 pr-3 font-mono">{v.filter_status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </PageContainer>
  )
}
