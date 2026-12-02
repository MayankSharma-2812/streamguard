import type {
  ApiAlert,
  ApiAmrFinding,
  ApiBatch,
  ApiBenchmarkResult,
  ApiExperiment,
  ApiRun,
  ApiSample,
  ApiToolHealth,
} from '@/lib/api-client'
import type {
  DemoAlert,
  DemoAmrFinding,
  DemoBatch,
  DemoExperiment,
  DemoRun,
  DemoSample,
  DemoToolReference,
  EvidenceState,
  OperationalStatus,
  SourceMode,
} from '@/lib/fixtures'

export type RunView = Omit<DemoRun, 'isDemoFixture'> & { isDemoFixture?: boolean }
export type SampleView = Omit<DemoSample, 'isDemoFixture'> & { isDemoFixture?: boolean }
export type AmrFindingViewItem = Omit<DemoAmrFinding, 'isDemoFixture'> & { isDemoFixture?: boolean }
export type AlertView = Omit<DemoAlert, 'isDemoFixture'> & { isDemoFixture?: boolean }
export type ExperimentView = Omit<DemoExperiment, 'isDemoFixture'> & { isDemoFixture?: boolean }

export function mapSourceMode(mode: string): SourceMode {
  if (mode === 'simulated_replay') return 'simulated_replay'
  if (mode === 'file_import') return 'file_import'
  if (mode === 'instrument_feed' || mode === 'live_device') return 'live_device'
  return 'file_import'
}

export function mapOperationalStatus(status: string): OperationalStatus {
  if (status === 'completed' || status === 'healthy') return 'healthy'
  if (status === 'running') return 'running'
  if (status === 'failed') return 'failed'
  if (status === 'candidate') return 'candidate'
  return 'not_assessed'
}

export function mapEvidenceState(state: string): EvidenceState {
  if (
    state === 'observed' ||
    state === 'candidate' ||
    state === 'supported' ||
    state === 'validated'
  ) {
    return state
  }
  return 'not_assessed'
}

export function mapApiRun(run: ApiRun, sampleCode?: string): RunView {
  return {
    id: run.id,
    runCode: run.run_code,
    sampleId: run.sample_id,
    sampleCode: sampleCode ?? run.sample_id.slice(0, 8),
    sourceMode: mapSourceMode(run.source_mode),
    inputFormat: run.input_format === 'fastq_gz' ? 'fastq_gz' : 'fastq',
    status: mapOperationalStatus(run.status),
    elapsedSeconds: 0,
    processedReads: 0,
    totalBatches: 0,
    completedBatches: 0,
    replaySpeedFactor: run.replay_speed_factor ?? null,
    pipelineProfile: run.pipeline_profile_id,
    startedAt: run.started_at ?? 'Pending',
  }
}

export function mapApiBatch(b: ApiBatch): DemoBatch {
  return {
    id: b.id,
    ordinal: b.ordinal,
    firstReadIndex: b.first_read_index,
    lastReadIndex: b.last_read_index,
    readCount: b.read_count,
    checksum: b.batch_checksum,
    status: mapOperationalStatus(b.status),
    latencyMs: 0,
    retries: 0,
  }
}

export function mapApiSample(s: ApiSample): SampleView {
  const st =
    s.source_type === 'wastewater' ||
    s.source_type === 'mock_community' ||
    s.source_type === 'isolate'
      ? s.source_type
      : 'other'
  return {
    id: s.id,
    sampleCode: s.sample_code,
    sourceType: st,
    workspace: 'live-api',
    locationLabel: s.location_label ?? 'Not specified',
    collectedAt: s.collected_at ?? s.created_at,
    totalReads: 0,
    qcPassRatePct: 0,
    latestCheckpoint: 'Live API',
    stagesConfigured: { taxonomy: true, amr: true, variants: true },
  }
}

export function mapApiAmrFinding(f: ApiAmrFinding, sampleCode?: string): AmrFindingViewItem {
  const level =
    f.evidence_level === 'contig' || f.evidence_level === 'genome' || f.evidence_level === 'isolate'
      ? f.evidence_level
      : 'read'
  const linkage =
    f.host_linkage_status === 'contig_linked' || f.host_linkage_status === 'isolate_confirmed'
      ? f.host_linkage_status
      : 'unlinked'
  return {
    id: f.id,
    sampleId: f.sample_id,
    sampleCode: sampleCode ?? f.sample_id.slice(0, 8),
    geneName: f.gene_name,
    accession: f.accession,
    resistanceClass: f.resistance_class,
    mechanism: f.mechanism,
    evidenceState: mapEvidenceState(f.evidence_state),
    identityPct: f.identity_pct,
    alignedCoveragePct: f.aligned_coverage_pct,
    supportingReads: f.supporting_reads,
    evidenceLevel: level,
    hostLinkageStatus: linkage,
    hostLinkageNote:
      linkage === 'unlinked'
        ? 'No host linkage established; sample-level co-occurrence does not prove host identity.'
        : 'Linked via assembly/isolate evidence.',
    toolVersion: `${f.tool_name} ${f.tool_version}`,
    databaseVersion: f.database_release,
    checkpoint: f.checkpoint,
    supportingReadIds: [],
    missingOrContradictoryNote: f.ambiguity_note || 'None recorded',
  }
}

export function mapApiAlert(a: ApiAlert): AlertView {
  const cat =
    a.category === 'taxon_signal' ||
    a.category === 'strain_signal' ||
    a.category === 'cross_sample_signal'
      ? a.category
      : 'amr_marker'
  const sev =
    a.operational_severity === 'high' || a.operational_severity === 'medium'
      ? a.operational_severity
      : 'low'
  const ack =
    a.acknowledgement_status === 'acknowledged' ||
    a.acknowledgement_status === 'resolved' ||
    a.acknowledgement_status === 'dismissed'
      ? a.acknowledgement_status
      : 'open'
  const combinedCaveats = [...a.missing_evidence_json, ...a.contradictory_evidence_json]
  return {
    id: a.id,
    title: a.title,
    category: cat,
    evidenceState: mapEvidenceState(a.evidence_state),
    severity: sev,
    acknowledgement: ack,
    sampleCode: a.sample_id.slice(0, 8),
    runCode: a.run_id.slice(0, 8),
    timestamp: a.last_evaluated_at,
    directObservation: a.summary,
    inference:
      'Gene presence is not phenotypic resistance; sample co-occurrence is not host linkage.',
    supportingEvidence: a.evidence_item_ids.length > 0 ? a.evidence_item_ids : ['See run evidence'],
    missingOrContradictory:
      combinedCaveats.length > 0 ? combinedCaveats : ['None recorded for this checkpoint'],
    thresholdConfigVersion: `${a.policy_version} (${a.policy_config_hash || 'default'})`,
    toolAndDbVersions: 'See run manifest',
    stateHistory: a.state_history_json.map((h) => ({
      timestamp: String(h.timestamp ?? a.last_evaluated_at),
      state: mapEvidenceState(String(h.to_state ?? a.evidence_state)),
      note: String(h.reason ?? 'Policy evaluation'),
    })),
  }
}

export function mapApiExperiment(
  e: ApiExperiment,
  benchmarks: ApiBenchmarkResult[] = [],
): ExperimentView {
  const hasTruth = Object.keys(e.labels_json).length > 0
  const firstMetrics = benchmarks[0]?.metrics_json
  const metrics =
    hasTruth &&
    firstMetrics &&
    typeof firstMetrics.precision === 'number' &&
    typeof firstMetrics.recall === 'number' &&
    typeof firstMetrics.f1 === 'number'
      ? {
          precision: firstMetrics.precision,
          recall: firstMetrics.recall,
          f1: firstMetrics.f1,
          falseAlertRate:
            typeof firstMetrics.false_alert_rate === 'number' ? firstMetrics.false_alert_rate : 0,
        }
      : null
  return {
    id: e.id,
    name: e.name,
    datasetRef: String(e.dataset_manifest_json.dataset_ref ?? 'Registered manifest'),
    replayProfile: String(e.replay_config_json.profile ?? 'Configured profile'),
    status: benchmarks.length > 0 ? 'healthy' : 'not_assessed',
    hasGroundTruth: hasTruth,
    batchVsIncrementalNote:
      benchmarks.length > 0
        ? `${benchmarks.length} benchmark result(s) recorded.`
        : 'No benchmark results recorded yet.',
    checkpoints: [],
    metrics,
  }
}

export function mapApiTool(t: ApiToolHealth): DemoToolReference {
  return {
    id: t.name,
    name: t.name,
    kind: t.kind === 'database' ? 'database' : 'tool',
    version: t.version,
    availability:
      t.status === 'available'
        ? 'available'
        : t.status === 'tool_unavailable'
          ? 'unavailable'
          : 'not_configured',
    referenceRelease: t.detail,
    checksum: 'See tool manifest',
    validationDate: 'Live probe',
  }
}
