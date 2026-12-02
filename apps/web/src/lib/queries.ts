import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  AlertSchema,
  type ApiAlert,
  type ApiSample,
  BatchSchema,
  BenchmarkResultSchema,
  ExperimentSchema,
  HealthResponseSchema,
  ProjectSchema,
  RunManifestSchema,
  RunQcSummarySchema,
  RunSchema,
  SampleAmrFindingsSchema,
  SampleSchema,
  SampleStrainEstimatesSchema,
  SampleTaxonomySchema,
  SampleVariantsSchema,
  ToolHealthSchema,
  apiFetch,
} from '@/lib/api-client'
import { useShellStore } from '@/stores/shell-store'

export function useBackendHealthQuery() {
  const demoMode = useShellStore((s) => s.demoMode)
  return useQuery({
    queryKey: ['health'],
    queryFn: () => apiFetch('/api/v1/health', HealthResponseSchema),
    enabled: !demoMode,
    refetchInterval: 30_000,
    retry: 1,
  })
}

export function useProjectsQuery() {
  const demoMode = useShellStore((s) => s.demoMode)
  return useQuery({
    queryKey: ['projects'],
    queryFn: () => apiFetch('/api/v1/projects', z.array(ProjectSchema)),
    enabled: !demoMode,
  })
}

export function useAllSamplesQuery() {
  const demoMode = useShellStore((s) => s.demoMode)
  return useQuery({
    queryKey: ['samples', 'all'],
    queryFn: async (): Promise<ApiSample[]> => {
      const projects = await apiFetch('/api/v1/projects', z.array(ProjectSchema))
      const lists = await Promise.all(
        projects.map((p) => apiFetch(`/api/v1/projects/${p.id}/samples`, z.array(SampleSchema))),
      )
      return lists.flat()
    },
    enabled: !demoMode,
  })
}

export function useRunsQuery() {
  const demoMode = useShellStore((s) => s.demoMode)
  return useQuery({
    queryKey: ['runs'],
    queryFn: () => apiFetch('/api/v1/runs', z.array(RunSchema)),
    enabled: !demoMode,
  })
}

export function useRunQuery(runId: string | undefined) {
  const demoMode = useShellStore((s) => s.demoMode)
  return useQuery({
    queryKey: ['runs', runId],
    queryFn: () => apiFetch(`/api/v1/runs/${runId}`, RunSchema),
    enabled: !demoMode && Boolean(runId),
  })
}

export function useRunBatchesQuery(runId: string | undefined) {
  const demoMode = useShellStore((s) => s.demoMode)
  return useQuery({
    queryKey: ['runs', runId, 'batches'],
    queryFn: () => apiFetch(`/api/v1/runs/${runId}/batches`, z.array(BatchSchema)),
    enabled: !demoMode && Boolean(runId),
  })
}

export function useRunQcQuery(runId: string | undefined) {
  const demoMode = useShellStore((s) => s.demoMode)
  return useQuery({
    queryKey: ['runs', runId, 'qc'],
    queryFn: () => apiFetch(`/api/v1/runs/${runId}/qc`, RunQcSummarySchema),
    enabled: !demoMode && Boolean(runId),
  })
}

export function useRunManifestQuery(runId: string | undefined) {
  const demoMode = useShellStore((s) => s.demoMode)
  return useQuery({
    queryKey: ['runs', runId, 'manifest'],
    queryFn: () => apiFetch(`/api/v1/runs/${runId}/manifest`, RunManifestSchema),
    enabled: !demoMode && Boolean(runId),
  })
}

export function useSampleQuery(sampleId: string | undefined) {
  const demoMode = useShellStore((s) => s.demoMode)
  return useQuery({
    queryKey: ['samples', sampleId],
    queryFn: () => apiFetch(`/api/v1/samples/${sampleId}`, SampleSchema),
    enabled: !demoMode && Boolean(sampleId),
  })
}

export function useSampleTaxonomyQuery(sampleId: string | undefined) {
  const demoMode = useShellStore((s) => s.demoMode)
  return useQuery({
    queryKey: ['samples', sampleId, 'taxonomy'],
    queryFn: () => apiFetch(`/api/v1/samples/${sampleId}/taxonomy`, SampleTaxonomySchema),
    enabled: !demoMode && Boolean(sampleId),
  })
}

export function useSampleAmrQuery(sampleId: string | undefined) {
  const demoMode = useShellStore((s) => s.demoMode)
  return useQuery({
    queryKey: ['samples', sampleId, 'amr'],
    queryFn: () => apiFetch(`/api/v1/samples/${sampleId}/amr-findings`, SampleAmrFindingsSchema),
    enabled: !demoMode && Boolean(sampleId),
  })
}

export function useSampleVariantsQuery(sampleId: string | undefined) {
  const demoMode = useShellStore((s) => s.demoMode)
  return useQuery({
    queryKey: ['samples', sampleId, 'variants'],
    queryFn: () => apiFetch(`/api/v1/samples/${sampleId}/variants`, SampleVariantsSchema),
    enabled: !demoMode && Boolean(sampleId),
  })
}

export function useSampleStrainsQuery(sampleId: string | undefined) {
  const demoMode = useShellStore((s) => s.demoMode)
  return useQuery({
    queryKey: ['samples', sampleId, 'strains'],
    queryFn: () =>
      apiFetch(`/api/v1/samples/${sampleId}/strain-estimates`, SampleStrainEstimatesSchema),
    enabled: !demoMode && Boolean(sampleId),
  })
}

export function useAlertsQuery() {
  const demoMode = useShellStore((s) => s.demoMode)
  return useQuery({
    queryKey: ['alerts'],
    queryFn: () => apiFetch('/api/v1/alerts', z.array(AlertSchema)),
    enabled: !demoMode,
  })
}

export function useAlertQuery(alertId: string | undefined) {
  const demoMode = useShellStore((s) => s.demoMode)
  return useQuery({
    queryKey: ['alerts', alertId],
    queryFn: () => apiFetch(`/api/v1/alerts/${alertId}`, AlertSchema),
    enabled: !demoMode && Boolean(alertId),
  })
}

export function useAcknowledgeAlertMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      alertId,
      status = 'acknowledged',
      note,
    }: {
      alertId: string
      status?: 'acknowledged' | 'resolved' | 'dismissed'
      note?: string
    }): Promise<ApiAlert> =>
      apiFetch(`/api/v1/alerts/${alertId}/acknowledge`, AlertSchema, {
        method: 'POST',
        body: JSON.stringify({ status, note }),
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(['alerts', updated.id], updated)
      void queryClient.invalidateQueries({ queryKey: ['alerts'] })
    },
  })
}

export function useExperimentsQuery() {
  const demoMode = useShellStore((s) => s.demoMode)
  return useQuery({
    queryKey: ['experiments'],
    queryFn: () => apiFetch('/api/v1/experiments', z.array(ExperimentSchema)),
    enabled: !demoMode,
  })
}

export function useExperimentQuery(experimentId: string | undefined) {
  const demoMode = useShellStore((s) => s.demoMode)
  return useQuery({
    queryKey: ['experiments', experimentId],
    queryFn: () => apiFetch(`/api/v1/experiments/${experimentId}`, ExperimentSchema),
    enabled: !demoMode && Boolean(experimentId),
  })
}

export function useExperimentBenchmarksQuery(experimentId: string | undefined) {
  const demoMode = useShellStore((s) => s.demoMode)
  return useQuery({
    queryKey: ['experiments', experimentId, 'benchmarks'],
    queryFn: () =>
      apiFetch(`/api/v1/experiments/${experimentId}/benchmarks`, z.array(BenchmarkResultSchema)),
    enabled: !demoMode && Boolean(experimentId),
  })
}

export function useReferenceToolsQuery() {
  const demoMode = useShellStore((s) => s.demoMode)
  return useQuery({
    queryKey: ['references', 'tools'],
    queryFn: () => apiFetch('/api/v1/references/tools', z.array(ToolHealthSchema)),
    enabled: !demoMode,
  })
}
