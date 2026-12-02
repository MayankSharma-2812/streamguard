import { z } from 'zod'

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? ''

export const BackendErrorEnvelopeSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    correlation_id: z.string().optional(),
    details: z.unknown().optional(),
  }),
})

export class ApiClientError extends Error {
  readonly status: number
  readonly code: string
  readonly correlationId?: string

  constructor(message: string, status: number, code = 'API_ERROR', correlationId?: string) {
    super(message)
    this.name = 'ApiClientError'
    this.status = status
    this.code = code
    this.correlationId = correlationId
  }
}

export async function apiFetch<T>(
  path: string,
  schema: z.ZodType<T>,
  init?: RequestInit,
): Promise<T> {
  let res: Response
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...init?.headers,
      },
    })
  } catch (err) {
    throw new ApiClientError(
      err instanceof Error ? err.message : 'Network error reaching StreamGuard API',
      0,
      'NETWORK_ERROR',
    )
  }

  const text = await res.text()
  let parsedBody: unknown = null
  if (text.length > 0) {
    try {
      parsedBody = JSON.parse(text)
    } catch {
      throw new ApiClientError(`Invalid JSON response from ${path}`, res.status, 'INVALID_JSON')
    }
  }

  if (!res.ok) {
    const env = BackendErrorEnvelopeSchema.safeParse(parsedBody)
    if (env.success) {
      throw new ApiClientError(
        env.data.error.message,
        res.status,
        env.data.error.code,
        env.data.error.correlation_id,
      )
    }
    throw new ApiClientError(`API request failed (${res.status})`, res.status, 'HTTP_ERROR')
  }

  const validated = schema.safeParse(parsedBody)
  if (!validated.success) {
    throw new ApiClientError(
      `Response validation failed for ${path}: ${validated.error.issues[0]?.message ?? 'unknown'}`,
      res.status,
      'SCHEMA_VALIDATION_ERROR',
    )
  }
  return validated.data
}

export const HealthResponseSchema = z.object({
  status: z.string(),
  service: z.string().optional(),
})

export const ProjectSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable().optional(),
  created_at: z.string(),
})
export type ApiProject = z.infer<typeof ProjectSchema>

export const SampleSchema = z.object({
  id: z.string(),
  project_id: z.string(),
  sample_code: z.string(),
  source_type: z.string(),
  collected_at: z.string().nullable().optional(),
  location_label: z.string().nullable().optional(),
  metadata_json: z.record(z.string(), z.unknown()).default({}),
  created_at: z.string(),
})
export type ApiSample = z.infer<typeof SampleSchema>

export const RunSchema = z.object({
  id: z.string(),
  sample_id: z.string(),
  run_code: z.string(),
  source_mode: z.string(),
  input_format: z.string(),
  status: z.string(),
  started_at: z.string().nullable().optional(),
  ended_at: z.string().nullable().optional(),
  replay_speed_factor: z.number().nullable().optional(),
  pipeline_profile_id: z.string(),
  source_metadata_json: z.record(z.string(), z.unknown()).default({}),
})
export type ApiRun = z.infer<typeof RunSchema>

export const BatchSchema = z.object({
  id: z.string(),
  run_id: z.string(),
  ordinal: z.number().int(),
  batch_checksum: z.string(),
  read_count: z.number().int(),
  first_read_index: z.number().int(),
  last_read_index: z.number().int(),
  artifact_uri: z.string(),
  status: z.string(),
  created_at: z.string(),
  processed_at: z.string().nullable().optional(),
})
export type ApiBatch = z.infer<typeof BatchSchema>

export const RunQcSummarySchema = z.object({
  run_id: z.string(),
  batches_completed: z.number().int(),
  total_reads: z.number().int(),
  accepted_reads: z.number().int(),
  rejected_reads: z.number().int(),
  min_length: z.number().int().nullable(),
  max_length: z.number().int().nullable(),
  mean_length: z.number().nullable(),
  median_length: z.number().nullable(),
  mean_q_score: z.number().nullable(),
  ambiguous_base_rate: z.number().nullable(),
  rejection_reasons: z.record(z.string(), z.number().int()).default({}),
})
export type ApiRunQcSummary = z.infer<typeof RunQcSummarySchema>

export const RunManifestSchema = z.object({
  run: RunSchema,
  artifacts: z.array(z.record(z.string(), z.unknown())).default([]),
  batches: z.array(BatchSchema).default([]),
})
export type ApiRunManifest = z.infer<typeof RunManifestSchema>

export const TaxonCountSchema = z.object({
  taxon_name: z.string(),
  taxon_id: z.string().nullable().optional(),
  rank: z.string(),
  read_count: z.number().int(),
  fraction_of_classified: z.number().nullable().optional(),
})

export const SampleTaxonomySchema = z.object({
  sample_id: z.string(),
  status: z.enum(['available', 'not_configured', 'tool_unavailable']),
  reason: z.string(),
  tool_name: z.string().nullable().optional(),
  tool_version: z.string().nullable().optional(),
  database_release: z.string().nullable().optional(),
  database_checksum: z.string().nullable().optional(),
  classified_reads: z.number().int().default(0),
  unclassified_reads: z.number().int().default(0),
  ambiguous_reads: z.number().int().default(0),
  taxa: z.array(TaxonCountSchema).default([]),
})
export type ApiSampleTaxonomy = z.infer<typeof SampleTaxonomySchema>

export const AmrFindingItemSchema = z.object({
  id: z.string(),
  run_id: z.string(),
  sample_id: z.string(),
  batch_id: z.string(),
  accession: z.string(),
  gene_name: z.string(),
  resistance_class: z.string(),
  mechanism: z.string(),
  evidence_state: z.string(),
  evidence_level: z.string(),
  host_linkage_status: z.string(),
  identity_pct: z.number(),
  aligned_coverage_pct: z.number(),
  alignment_length_bp: z.number().int(),
  supporting_reads: z.number().int(),
  mean_mapq: z.number(),
  ambiguity_flag: z.number().int(),
  ambiguity_note: z.string(),
  database_release: z.string(),
  database_checksum: z.string(),
  tool_name: z.string(),
  tool_version: z.string(),
  checkpoint: z.string(),
  created_at: z.string(),
})
export type ApiAmrFinding = z.infer<typeof AmrFindingItemSchema>

export const SampleAmrFindingsSchema = z.object({
  sample_id: z.string(),
  status: z.enum(['available', 'not_configured', 'tool_unavailable']),
  reason: z.string(),
  findings: z.array(AmrFindingItemSchema).default([]),
})
export type ApiSampleAmrFindings = z.infer<typeof SampleAmrFindingsSchema>

export const VariantObservationSchema = z.object({
  id: z.string(),
  run_id: z.string(),
  sample_id: z.string(),
  batch_id: z.string().nullable(),
  reference_accession: z.string(),
  reference_version: z.string(),
  position: z.number().int(),
  ref_allele: z.string(),
  alt_allele: z.string(),
  depth: z.number().int(),
  ref_count: z.number().int(),
  alt_count: z.number().int(),
  allele_frequency: z.number().nullable(),
  mean_base_quality: z.number().nullable(),
  mean_mapping_quality: z.number().nullable(),
  forward_alt_count: z.number().int(),
  reverse_alt_count: z.number().int(),
  read_ids_json: z.array(z.string()).default([]),
  phasing_linkage_json: z.record(z.string(), z.unknown()).default({}),
  callability_status: z.string(),
  filter_status: z.string(),
  uncertainty_note: z.string(),
  tool_name: z.string(),
  tool_version: z.string(),
  created_at: z.string(),
})
export type ApiVariantObservation = z.infer<typeof VariantObservationSchema>

export const SampleVariantsSchema = z.object({
  sample_id: z.string(),
  status: z.enum(['available', 'not_configured', 'tool_unavailable']),
  reason: z.string(),
  variants: z.array(VariantObservationSchema).default([]),
})
export type ApiSampleVariants = z.infer<typeof SampleVariantsSchema>

export const StrainRefinementResultSchema = z.object({
  id: z.string(),
  run_id: z.string(),
  sample_id: z.string(),
  tool_name: z.string(),
  tool_version: z.string(),
  assembly_artifact_uri: z.string(),
  assembly_checksum: z.string(),
  status: z.string(),
  haplotype_count: z.number().int().nullable(),
  strains_json: z.array(z.record(z.string(), z.unknown())).default([]),
  caveats_json: z.record(z.string(), z.unknown()).default({}),
  created_at: z.string(),
})

export const SampleStrainEstimatesSchema = z.object({
  sample_id: z.string(),
  status: z.enum(['available', 'not_configured', 'tool_unavailable']),
  reason: z.string(),
  refinement_mode: z.string().default('offline_assembly_only'),
  estimates: z.array(StrainRefinementResultSchema).default([]),
})
export type ApiSampleStrainEstimates = z.infer<typeof SampleStrainEstimatesSchema>

export const AlertSchema = z.object({
  id: z.string(),
  category: z.string(),
  evidence_state: z.string(),
  operational_severity: z.string(),
  acknowledgement_status: z.string(),
  sample_id: z.string(),
  run_id: z.string(),
  subject_key: z.string().default('default'),
  title: z.string(),
  summary: z.string(),
  evidence_item_ids: z.array(z.string()).default([]),
  missing_evidence_json: z.array(z.string()).default([]),
  contradictory_evidence_json: z.array(z.string()).default([]),
  state_history_json: z.array(z.record(z.string(), z.unknown())).default([]),
  policy_version: z.string(),
  policy_config_hash: z.string().default(''),
  acknowledged_by: z.string().nullable().optional(),
  acknowledged_at: z.string().nullable().optional(),
  acknowledgement_note: z.string().nullable().optional(),
  created_at: z.string(),
  last_evaluated_at: z.string(),
})
export type ApiAlert = z.infer<typeof AlertSchema>

export const ExperimentSchema = z.object({
  id: z.string(),
  name: z.string(),
  dataset_manifest_json: z.record(z.string(), z.unknown()).default({}),
  baseline_config_json: z.record(z.string(), z.unknown()).default({}),
  replay_config_json: z.record(z.string(), z.unknown()).default({}),
  labels_json: z.record(z.string(), z.unknown()).default({}),
  created_at: z.string(),
})
export type ApiExperiment = z.infer<typeof ExperimentSchema>

export const BenchmarkResultSchema = z.object({
  id: z.string(),
  experiment_id: z.string(),
  run_id: z.string(),
  metrics_json: z.record(z.string(), z.unknown()).default({}),
  created_at: z.string(),
})
export type ApiBenchmarkResult = z.infer<typeof BenchmarkResultSchema>

export const ToolHealthSchema = z.object({
  name: z.string(),
  kind: z.string(),
  version: z.string(),
  status: z.enum(['available', 'not_configured', 'tool_unavailable']),
  detail: z.string(),
})
export type ApiToolHealth = z.infer<typeof ToolHealthSchema>

export const EventEnvelopeSchema = z.object({
  event_id: z.string(),
  event_type: z.string(),
  occurred_at: z.string(),
  run_id: z.string(),
  sample_id: z.string().nullable().optional(),
  batch_id: z.string().nullable().optional(),
  sequence: z.number().int().nonnegative(),
  source_mode: z.string(),
  payload: z.record(z.string(), z.unknown()),
  schema_version: z.string(),
})
export type ApiEventEnvelope = z.infer<typeof EventEnvelopeSchema>
