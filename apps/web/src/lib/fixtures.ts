import { z } from 'zod'

export const EvidenceStateSchema = z.enum([
  'observed',
  'candidate',
  'supported',
  'validated',
  'not_assessed',
])
export type EvidenceState = z.infer<typeof EvidenceStateSchema>

export const SourceModeSchema = z.enum(['demo_data', 'simulated_replay', 'file_import', 'live_device'])
export type SourceMode = z.infer<typeof SourceModeSchema>

export const OperationalStatusSchema = z.enum(['healthy', 'running', 'candidate', 'failed', 'not_assessed'])
export type OperationalStatus = z.infer<typeof OperationalStatusSchema>

export const DemoRunSchema = z.object({
  id: z.string(),
  runCode: z.string(),
  sampleId: z.string(),
  sampleCode: z.string(),
  sourceMode: SourceModeSchema,
  inputFormat: z.enum(['fastq', 'fastq_gz']),
  status: OperationalStatusSchema,
  elapsedSeconds: z.number().int().nonnegative(),
  processedReads: z.number().int().nonnegative(),
  totalBatches: z.number().int().nonnegative(),
  completedBatches: z.number().int().nonnegative(),
  replaySpeedFactor: z.number().nullable(),
  pipelineProfile: z.string(),
  startedAt: z.string(),
  isDemoFixture: z.literal(true),
})
export type DemoRun = z.infer<typeof DemoRunSchema>

export const DemoBatchSchema = z.object({
  id: z.string(),
  ordinal: z.number().int().positive(),
  firstReadIndex: z.number().int().positive(),
  lastReadIndex: z.number().int().positive(),
  readCount: z.number().int().positive(),
  checksum: z.string(),
  status: OperationalStatusSchema,
  latencyMs: z.number().int().nonnegative(),
  retries: z.number().int().nonnegative(),
})
export type DemoBatch = z.infer<typeof DemoBatchSchema>

export const ThroughputPointSchema = z.object({
  timeLabel: z.string(),
  readsPerMin: z.number().nonnegative(),
  cumulativeReads: z.number().nonnegative(),
  window: z.enum(['15m', '1h', 'all']),
})
export type ThroughputPoint = z.infer<typeof ThroughputPointSchema>

export const StageHealthSchema = z.object({
  stage: z.string(),
  status: OperationalStatusSchema,
  avgLatencyMs: z.number().int().nonnegative(),
  note: z.string(),
})
export type StageHealth = z.infer<typeof StageHealthSchema>

export const ActivityItemSchema = z.object({
  id: z.string(),
  timestamp: z.string(),
  runCode: z.string(),
  message: z.string(),
})
export type ActivityItem = z.infer<typeof ActivityItemSchema>

export const DemoRunDetailSchema = z.object({
  run: DemoRunSchema,
  qcSummary: z.object({
    acceptedReads: z.number().int().nonnegative(),
    rejectedReads: z.number().int().nonnegative(),
    medianLengthBp: z.number().int().positive(),
    medianQScore: z.number().positive(),
    queuedBatches: z.number().int().nonnegative(),
    processingBatches: z.number().int().nonnegative(),
    completedBatches: z.number().int().nonnegative(),
  }),
  stages: z.array(StageHealthSchema),
  throughput: z.array(ThroughputPointSchema),
  batches: z.array(DemoBatchSchema),
  manifest: z.object({
    inputFilename: z.string(),
    inputSha256: z.string(),
    batchSizeReads: z.number().int().positive(),
    pipelineVersion: z.string(),
    toolVersions: z.array(z.object({ name: z.string(), version: z.string(), status: z.string() })),
  }),
})
export type DemoRunDetail = z.infer<typeof DemoRunDetailSchema>

export const DemoSampleSchema = z.object({
  id: z.string(),
  sampleCode: z.string(),
  sourceType: z.enum(['wastewater', 'mock_community', 'isolate', 'other']),
  workspace: z.string(),
  locationLabel: z.string(),
  collectedAt: z.string(),
  totalReads: z.number().int().nonnegative(),
  qcPassRatePct: z.number().nonnegative(),
  latestCheckpoint: z.string(),
  stagesConfigured: z.object({
    taxonomy: z.boolean(),
    amr: z.boolean(),
    variants: z.boolean(),
  }),
  isDemoFixture: z.literal(true),
})
export type DemoSample = z.infer<typeof DemoSampleSchema>

export const DemoTaxonFindingSchema = z.object({
  id: z.string(),
  sampleId: z.string(),
  taxonName: z.string(),
  supportedRank: z.enum(['species', 'genus', 'family', 'unclassified']),
  readCount: z.number().int().nonnegative(),
  classificationSharePct: z.number().nonnegative(),
  ambiguityNote: z.string(),
  databaseVersion: z.string(),
})
export type DemoTaxonFinding = z.infer<typeof DemoTaxonFindingSchema>

export const DemoAmrFindingSchema = z.object({
  id: z.string(),
  sampleId: z.string(),
  sampleCode: z.string(),
  geneName: z.string(),
  accession: z.string(),
  resistanceClass: z.string(),
  mechanism: z.string(),
  evidenceState: EvidenceStateSchema,
  identityPct: z.number().nonnegative(),
  alignedCoveragePct: z.number().nonnegative(),
  supportingReads: z.number().int().nonnegative(),
  evidenceLevel: z.enum(['read', 'contig', 'genome', 'isolate']),
  hostLinkageStatus: z.enum(['unlinked', 'contig_linked', 'isolate_confirmed']),
  hostLinkageNote: z.string(),
  toolVersion: z.string(),
  databaseVersion: z.string(),
  checkpoint: z.string(),
  supportingReadIds: z.array(z.string()),
  missingOrContradictoryNote: z.string(),
  isDemoFixture: z.literal(true),
})
export type DemoAmrFinding = z.infer<typeof DemoAmrFindingSchema>

export const DemoProvenanceRecordSchema = z.object({
  sampleId: z.string(),
  inputSha256: z.string(),
  pipelineVersion: z.string(),
  executions: z.array(
    z.object({
      id: z.string(),
      stage: z.string(),
      toolName: z.string(),
      toolVersion: z.string(),
      referenceRelease: z.string(),
      status: OperationalStatusSchema,
      executedAt: z.string(),
    }),
  ),
})
export type DemoProvenanceRecord = z.infer<typeof DemoProvenanceRecordSchema>

export const DemoAlertSchema = z.object({
  id: z.string(),
  title: z.string(),
  category: z.enum(['amr_marker', 'taxon_signal', 'strain_signal', 'cross_sample_signal']),
  evidenceState: EvidenceStateSchema,
  severity: z.enum(['low', 'medium', 'high']),
  acknowledgement: z.enum(['open', 'acknowledged', 'resolved', 'dismissed']),
  sampleCode: z.string(),
  runCode: z.string(),
  timestamp: z.string(),
  directObservation: z.string(),
  inference: z.string(),
  supportingEvidence: z.array(z.string()),
  missingOrContradictory: z.array(z.string()),
  thresholdConfigVersion: z.string(),
  toolAndDbVersions: z.string(),
  stateHistory: z.array(
    z.object({
      timestamp: z.string(),
      state: EvidenceStateSchema,
      note: z.string(),
    }),
  ),
  isDemoFixture: z.literal(true),
})
export type DemoAlert = z.infer<typeof DemoAlertSchema>

export const DemoExperimentSchema = z.object({
  id: z.string(),
  name: z.string(),
  datasetRef: z.string(),
  replayProfile: z.string(),
  status: z.enum(['healthy', 'running', 'not_assessed']),
  hasGroundTruth: z.boolean(),
  batchVsIncrementalNote: z.string(),
  checkpoints: z.array(
    z.object({
      readCount: z.number().int().nonnegative(),
      elapsedSimSec: z.number().int().nonnegative(),
      candidateCount: z.number().int().nonnegative(),
      supportedCount: z.number().int().nonnegative(),
    }),
  ),
  metrics: z
    .object({
      precision: z.number(),
      recall: z.number(),
      f1: z.number(),
      falseAlertRate: z.number(),
    })
    .nullable(),
  isDemoFixture: z.literal(true),
})
export type DemoExperiment = z.infer<typeof DemoExperimentSchema>

export const DemoToolReferenceSchema = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.enum(['tool', 'database']),
  version: z.string(),
  availability: z.enum(['available', 'unavailable', 'not_configured']),
  referenceRelease: z.string(),
  checksum: z.string(),
  validationDate: z.string(),
})
export type DemoToolReference = z.infer<typeof DemoToolReferenceSchema>

const DEMO_RUNS: DemoRun[] = DemoRunSchema.array().parse([
  {
    id: 'demo-run-001',
    runCode: 'DEMO-SIM-001',
    sampleId: 'demo-sample-001',
    sampleCode: 'DEMO-WW-01',
    sourceMode: 'simulated_replay',
    inputFormat: 'fastq',
    status: 'running',
    elapsedSeconds: 134,
    processedReads: 3000,
    totalBatches: 12,
    completedBatches: 10,
    replaySpeedFactor: 5,
    pipelineProfile: 'mvp-fastq-replay-v1',
    startedAt: '2026-12-02T09:35:00Z',
    isDemoFixture: true,
  },
  {
    id: 'demo-run-002',
    runCode: 'DEMO-FILE-002',
    sampleId: 'demo-sample-002',
    sampleCode: 'DEMO-ZYMO-01',
    sourceMode: 'demo_data',
    inputFormat: 'fastq_gz',
    status: 'healthy',
    elapsedSeconds: 420,
    processedReads: 5000,
    totalBatches: 20,
    completedBatches: 20,
    replaySpeedFactor: null,
    pipelineProfile: 'mvp-fastq-replay-v1',
    startedAt: '2026-12-02T08:50:00Z',
    isDemoFixture: true,
  },
  {
    id: 'demo-run-003',
    runCode: 'DEMO-SIM-003',
    sampleId: 'demo-sample-002',
    sampleCode: 'DEMO-ZYMO-01',
    sourceMode: 'simulated_replay',
    inputFormat: 'fastq',
    status: 'healthy',
    elapsedSeconds: 310,
    processedReads: 2500,
    totalBatches: 10,
    completedBatches: 10,
    replaySpeedFactor: 10,
    pipelineProfile: 'mvp-fastq-replay-v1',
    startedAt: '2026-12-02T08:10:00Z',
    isDemoFixture: true,
  },
  {
    id: 'demo-run-004',
    runCode: 'DEMO-SIM-004',
    sampleId: 'demo-sample-001',
    sampleCode: 'DEMO-WW-01',
    sourceMode: 'simulated_replay',
    inputFormat: 'fastq',
    status: 'candidate',
    elapsedSeconds: 265,
    processedReads: 2000,
    totalBatches: 8,
    completedBatches: 8,
    replaySpeedFactor: 5,
    pipelineProfile: 'mvp-fastq-replay-v1',
    startedAt: '2026-12-02T07:45:00Z',
    isDemoFixture: true,
  },
  {
    id: 'demo-run-005',
    runCode: 'DEMO-FILE-005',
    sampleId: 'demo-sample-001',
    sampleCode: 'DEMO-WW-02',
    sourceMode: 'demo_data',
    inputFormat: 'fastq_gz',
    status: 'failed',
    elapsedSeconds: 48,
    processedReads: 500,
    totalBatches: 8,
    completedBatches: 2,
    replaySpeedFactor: null,
    pipelineProfile: 'mvp-fastq-replay-v1',
    startedAt: '2026-12-02T07:15:00Z',
    isDemoFixture: true,
  },
  {
    id: 'demo-run-006',
    runCode: 'DEMO-SIM-006',
    sampleId: 'demo-sample-002',
    sampleCode: 'DEMO-ZYMO-02',
    sourceMode: 'simulated_replay',
    inputFormat: 'fastq',
    status: 'healthy',
    elapsedSeconds: 195,
    processedReads: 1500,
    totalBatches: 6,
    completedBatches: 6,
    replaySpeedFactor: 5,
    pipelineProfile: 'mvp-fastq-replay-v1',
    startedAt: '2026-12-02T06:50:00Z',
    isDemoFixture: true,
  },
  {
    id: 'demo-run-007',
    runCode: 'DEMO-FILE-007',
    sampleId: 'demo-sample-001',
    sampleCode: 'DEMO-WW-03',
    sourceMode: 'demo_data',
    inputFormat: 'fastq',
    status: 'not_assessed',
    elapsedSeconds: 0,
    processedReads: 0,
    totalBatches: 0,
    completedBatches: 0,
    replaySpeedFactor: null,
    pipelineProfile: 'mvp-fastq-replay-v1',
    startedAt: '2026-12-02T06:30:00Z',
    isDemoFixture: true,
  },
])

const DEMO_STAGE_HEALTH: StageHealth[] = StageHealthSchema.array().parse([
  { stage: 'Ingest & Batch', status: 'healthy', avgLatencyMs: 14, note: 'Bounded FASTQ reader' },
  { stage: 'QC Summary', status: 'healthy', avgLatencyMs: 42, note: 'Length & Q-score bins' },
  { stage: 'Taxonomy', status: 'not_assessed', avgLatencyMs: 0, note: 'Fixture adapter (Kraken2 not installed)' },
  { stage: 'AMR Evidence', status: 'not_assessed', avgLatencyMs: 0, note: 'Fixture adapter (minimap2 not installed)' },
  { stage: 'Aggregation', status: 'healthy', avgLatencyMs: 18, note: 'Idempotent batch upserts' },
  { stage: 'Alert Policy', status: 'healthy', avgLatencyMs: 9, note: 'policy-v1.0 (uncalibrated demo)' },
])

const DEMO_THROUGHPUT: ThroughputPoint[] = ThroughputPointSchema.array().parse([
  { timeLabel: '00:00', readsPerMin: 0, cumulativeReads: 0, window: '15m' },
  { timeLabel: '00:20', readsPerMin: 750, cumulativeReads: 250, window: '15m' },
  { timeLabel: '00:40', readsPerMin: 1200, cumulativeReads: 750, window: '15m' },
  { timeLabel: '01:00', readsPerMin: 1500, cumulativeReads: 1250, window: '15m' },
  { timeLabel: '01:20', readsPerMin: 1450, cumulativeReads: 1750, window: '15m' },
  { timeLabel: '01:40', readsPerMin: 1600, cumulativeReads: 2250, window: '15m' },
  { timeLabel: '02:00', readsPerMin: 1520, cumulativeReads: 2750, window: '15m' },
  { timeLabel: '02:14', readsPerMin: 1480, cumulativeReads: 3000, window: '15m' },
])

const DEMO_BATCHES: DemoBatch[] = DemoBatchSchema.array().parse(
  Array.from({ length: 12 }, (_, idx) => {
    const ordinal = 12 - idx
    const first = (ordinal - 1) * 250 + 1
    const last = ordinal * 250
    const status = ordinal === 12 ? 'running' : ordinal === 11 ? 'running' : 'healthy'
    return {
      id: `b_${String(ordinal).padStart(4, '0')}`,
      ordinal,
      firstReadIndex: first,
      lastReadIndex: last,
      readCount: 250,
      checksum: `sha256:${ordinal.toString(16).padStart(4, '0')}a94f81c2`,
      status,
      latencyMs: status === 'running' ? 180 : 310 + (ordinal % 4) * 45,
      retries: ordinal === 5 ? 1 : 0,
    }
  }),
)

const DEMO_ACTIVITY: ActivityItem[] = ActivityItemSchema.array().parse([
  { id: 'act-1', timestamp: '09:37:14', runCode: 'DEMO-SIM-001', message: 'Batch b_0010 persisted; cumulative 2,500 reads' },
  { id: 'act-2', timestamp: '09:36:50', runCode: 'DEMO-SIM-001', message: 'Batch b_0009 QC summary completed (242 accepted)' },
  { id: 'act-3', timestamp: '09:35:00', runCode: 'DEMO-SIM-001', message: 'Simulated replay started at 5x speed (250 reads/batch)' },
  { id: 'act-4', timestamp: '08:57:00', runCode: 'DEMO-FILE-002', message: 'Run completed: 20/20 batches processed' },
])

const DEMO_SAMPLES = DemoSampleSchema.array().parse([
  {
    id: 'demo-sample-001',
    sampleCode: 'DEMO-WW-01',
    sourceType: 'wastewater',
    workspace: 'local-research',
    locationLabel: 'Wastewater Region B (coarsened)',
    collectedAt: '2026-11-18',
    totalReads: 3000,
    qcPassRatePct: 96.0,
    latestCheckpoint: 'b_0010 (2,500 reads)',
    stagesConfigured: { taxonomy: true, amr: true, variants: false },
    isDemoFixture: true,
  },
  {
    id: 'demo-sample-002',
    sampleCode: 'DEMO-ZYMO-01',
    sourceType: 'mock_community',
    workspace: 'mock-community-eval',
    locationLabel: 'Controlled Mock Community',
    collectedAt: '2026-11-12',
    totalReads: 5000,
    qcPassRatePct: 98.2,
    latestCheckpoint: 'b_0020 (5,000 reads)',
    stagesConfigured: { taxonomy: true, amr: false, variants: false },
    isDemoFixture: true,
  },
])

const DEMO_TAXONOMY: DemoTaxonFinding[] = DemoTaxonFindingSchema.array().parse([
  {
    id: 'tax-1',
    sampleId: 'demo-sample-001',
    taxonName: 'Enterobacteriaceae',
    supportedRank: 'family',
    readCount: 840,
    classificationSharePct: 28.0,
    ambiguityNote: 'Shared k-mers across Escherichia/Klebsiella; family rank supported',
    databaseVersion: 'demo-k2-ref-2026',
  },
  {
    id: 'tax-2',
    sampleId: 'demo-sample-001',
    taxonName: 'Pseudomonas',
    supportedRank: 'genus',
    readCount: 410,
    classificationSharePct: 13.7,
    ambiguityNote: 'Genus-level k-mer support; species unresolved on current read length',
    databaseVersion: 'demo-k2-ref-2026',
  },
  {
    id: 'tax-3',
    sampleId: 'demo-sample-001',
    taxonName: 'Unclassified',
    supportedRank: 'unclassified',
    readCount: 620,
    classificationSharePct: 20.7,
    ambiguityNote: 'No database k-mer match above LCA threshold',
    databaseVersion: 'demo-k2-ref-2026',
  },
  {
    id: 'tax-4',
    sampleId: 'demo-sample-002',
    taxonName: 'Listeria monocytogenes',
    supportedRank: 'species',
    readCount: 1120,
    classificationSharePct: 22.4,
    ambiguityNote: 'Consistent long-read k-mer support in mock community',
    databaseVersion: 'demo-k2-ref-2026',
  },
])

const DEMO_AMR_FINDINGS: DemoAmrFinding[] = DemoAmrFindingSchema.array().parse([
  {
    id: 'amr-1',
    sampleId: 'demo-sample-001',
    sampleCode: 'DEMO-WW-01',
    geneName: 'blaCTX-M-15',
    accession: 'ARO:3001878 / NG_048935.1',
    resistanceClass: 'Beta-lactam',
    mechanism: 'Antibiotic inactivation (ESBL)',
    evidenceState: 'candidate',
    identityPct: 97.4,
    alignedCoveragePct: 84.2,
    supportingReads: 9,
    evidenceLevel: 'read',
    hostLinkageStatus: 'unlinked',
    hostLinkageNote: 'Sample-level co-occurrence only; no contig or flanking-sequence host linkage.',
    toolVersion: 'minimap2-2.28-demo-fixture',
    databaseVersion: 'CARD-demo-subset',
    checkpoint: 'b_0010',
    supportingReadIds: [
      'read_9f8a7c12-4b3e-4d1a-9f22-001a2b3c4d5e_ch124_strand+',
      'read_2c1e9b04-7a11-48f0-b312-998877665544_ch089_strand-',
    ],
    missingOrContradictoryNote: 'No assembled contig confirmation yet; phenotypic expression not assessed.',
    isDemoFixture: true,
  },
  {
    id: 'amr-2',
    sampleId: 'demo-sample-001',
    sampleCode: 'DEMO-WW-01',
    geneName: 'sul1',
    accession: 'ARO:3000410 / NG_048109.1',
    resistanceClass: 'Sulfonamide',
    mechanism: 'Antibiotic target replacement',
    evidenceState: 'observed',
    identityPct: 93.1,
    alignedCoveragePct: 61.5,
    supportingReads: 3,
    evidenceLevel: 'read',
    hostLinkageStatus: 'unlinked',
    hostLinkageNote: 'Observed on raw reads only; host organism not determined.',
    toolVersion: 'minimap2-2.28-demo-fixture',
    databaseVersion: 'CARD-demo-subset',
    checkpoint: 'b_0008',
    supportingReadIds: [
      'read_7a6b5c4d-1122-3344-5566-778899aabbcc_ch012_strand+',
    ],
    missingOrContradictoryNote: 'Low read support (3 reads); below candidate threshold.',
    isDemoFixture: true,
  },
])

const DEMO_PROVENANCE: DemoProvenanceRecord[] = DemoProvenanceRecordSchema.array().parse([
  {
    sampleId: 'demo-sample-001',
    inputSha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    pipelineVersion: '0.1.0-demo',
    executions: [
      {
        id: 'exec-1',
        stage: 'QC Summary',
        toolName: 'streamguard-qc-fixture',
        toolVersion: '0.1.0-demo',
        referenceRelease: 'N/A',
        status: 'healthy',
        executedAt: '2026-12-02T09:36:50Z',
      },
      {
        id: 'exec-2',
        stage: 'Taxonomy',
        toolName: 'kraken2-fixture',
        toolVersion: 'demo-adapter',
        referenceRelease: 'demo-k2-ref-2026',
        status: 'not_assessed',
        executedAt: '2026-12-02T09:37:00Z',
      },
      {
        id: 'exec-3',
        stage: 'AMR Evidence',
        toolName: 'minimap2-fixture',
        toolVersion: 'demo-adapter',
        referenceRelease: 'CARD-demo-subset',
        status: 'not_assessed',
        executedAt: '2026-12-02T09:37:10Z',
      },
    ],
  },
])

const DEMO_ALERTS = DemoAlertSchema.array().parse([
  {
    id: 'demo-alert-001',
    title: 'DEMO candidate blaCTX-M-15 sequence alignment',
    category: 'amr_marker',
    evidenceState: 'candidate',
    severity: 'medium',
    acknowledgement: 'open',
    sampleCode: 'DEMO-WW-01',
    runCode: 'DEMO-SIM-001',
    timestamp: '2026-12-02T09:37:14Z',
    directObservation: '9 long reads aligned to blaCTX-M-15 reference (97.4% identity, 84.2% aligned coverage) across batches b_0006–b_0010.',
    inference: 'Candidate AMR-associated sequence match; does not prove expressed phenotypic resistance or host organism.',
    supportingEvidence: [
      '9 independent supporting reads across 5 consecutive batches',
      'Median read Q-score 14.2; passed QC length filter',
    ],
    missingOrContradictory: [
      'No assembled contig or flanking-sequence host linkage',
      'No phenotypic susceptibility assay or confirmatory AMRFinderPlus contig run',
    ],
    thresholdConfigVersion: 'policy-v1.0 (uncalibrated demo)',
    toolAndDbVersions: 'minimap2-2.28-demo-fixture · CARD-demo-subset',
    stateHistory: [
      { timestamp: '2026-12-02T09:36:10Z', state: 'observed', note: 'First 3 reads aligned in batch b_0006' },
      { timestamp: '2026-12-02T09:37:14Z', state: 'candidate', note: 'Crossed 5-read screening threshold in b_0010' },
    ],
    isDemoFixture: true,
  },
  {
    id: 'demo-alert-002',
    title: 'DEMO observed Enterobacteriaceae taxon signal',
    category: 'taxon_signal',
    evidenceState: 'observed',
    severity: 'low',
    acknowledgement: 'acknowledged',
    sampleCode: 'DEMO-ZYMO-01',
    runCode: 'DEMO-FILE-002',
    timestamp: '2026-12-02T08:55:00Z',
    directObservation: '840 reads classified at Enterobacteriaceae family rank (k-mer LCA).',
    inference: 'Family-level taxonomic signal observed; species-level resolution is not supported on these k-mers.',
    supportingEvidence: ['Consistent family-rank k-mer hits across 20 batches'],
    missingOrContradictory: ['Species-level k-mer ambiguity between Escherichia and Klebsiella'],
    thresholdConfigVersion: 'policy-v1.0 (uncalibrated demo)',
    toolAndDbVersions: 'kraken2-fixture · demo-k2-ref-2026',
    stateHistory: [
      { timestamp: '2026-12-02T08:55:00Z', state: 'observed', note: 'Recorded in batch summary' },
    ],
    isDemoFixture: true,
  },
])

const DEMO_EXPERIMENTS = DemoExperimentSchema.array().parse([
  {
    id: 'demo-exp-001',
    name: 'DEMO ZymoBIOMICS incremental checkpoint check',
    datasetRef: 'PRJNA804004 (mock community fixture)',
    replayProfile: 'mvp-fastq-replay-v1 · 250 reads/batch · 5x',
    status: 'healthy',
    hasGroundTruth: true,
    batchVsIncrementalNote:
      'Incremental checkpoints at 2,500 and 5,000 reads matched final batch-mode fixture taxonomy ranks.',
    checkpoints: [
      { readCount: 1000, elapsedSimSec: 60, candidateCount: 2, supportedCount: 1 },
      { readCount: 2500, elapsedSimSec: 150, candidateCount: 3, supportedCount: 2 },
      { readCount: 5000, elapsedSimSec: 300, candidateCount: 3, supportedCount: 3 },
    ],
    metrics: {
      precision: 0.92,
      recall: 0.88,
      f1: 0.9,
      falseAlertRate: 0.04,
    },
    isDemoFixture: true,
  },
  {
    id: 'demo-exp-002',
    name: 'DEMO Wastewater unlabelled surveillance replay',
    datasetRef: 'PRJNA1216731 (unlabelled wastewater fixture)',
    replayProfile: 'mvp-fastq-replay-v1 · 250 reads/batch · 5x',
    status: 'not_assessed',
    hasGroundTruth: false,
    batchVsIncrementalNote:
      'Incremental replay completed; ground-truth phenotypic/host labels are unavailable for this real-world sample.',
    checkpoints: [
      { readCount: 1250, elapsedSimSec: 75, candidateCount: 1, supportedCount: 0 },
      { readCount: 3000, elapsedSimSec: 134, candidateCount: 2, supportedCount: 0 },
    ],
    metrics: null,
    isDemoFixture: true,
  },
])

const DEMO_REFERENCES: DemoToolReference[] = DemoToolReferenceSchema.array().parse([
  {
    id: 'ref-1',
    name: 'fastq-replay-adapter',
    kind: 'tool',
    version: '0.1.0-demo',
    availability: 'available',
    referenceRelease: 'N/A (parser)',
    checksum: 'sha256:fixture-internal',
    validationDate: '2026-12-02',
  },
  {
    id: 'ref-2',
    name: 'minimap2',
    kind: 'tool',
    version: 'not installed',
    availability: 'unavailable',
    referenceRelease: 'N/A',
    checksum: '—',
    validationDate: 'Not validated',
  },
  {
    id: 'ref-3',
    name: 'kraken2',
    kind: 'tool',
    version: 'not installed',
    availability: 'unavailable',
    referenceRelease: 'N/A',
    checksum: '—',
    validationDate: 'Not validated',
  },
  {
    id: 'ref-4',
    name: 'CARD AMR Reference Catalog',
    kind: 'database',
    version: 'not configured',
    availability: 'not_configured',
    referenceRelease: 'Manual download required',
    checksum: '—',
    validationDate: 'Not validated',
  },
  {
    id: 'ref-5',
    name: 'NCBI AMRFinderPlus DB',
    kind: 'database',
    version: 'not configured',
    availability: 'not_configured',
    referenceRelease: 'Manual download required',
    checksum: '—',
    validationDate: 'Not validated',
  },
])

export const WORKSPACES = ['local-research', 'mock-community-eval'] as const

export async function fetchDemoOverview() {
  const activeRuns = DEMO_RUNS.filter((r) => r.status === 'running')
  const totalReads = DEMO_RUNS.reduce((sum, r) => sum + r.processedReads, 0)
  const queueBacklog = DEMO_RUNS.reduce((sum, r) => sum + Math.max(0, r.totalBatches - r.completedBatches), 0)
  const openAlerts = DEMO_ALERTS.filter((a) => a.acknowledgement === 'open').length

  return {
    isDemoFixture: true as const,
    summary: {
      activeRunsCount: activeRuns.length,
      totalReadsProcessed: totalReads,
      queueBacklogBatches: queueBacklog,
      workersHealthyLabel: '0 / 0 (fixture)',
      openAlertsCount: openAlerts,
    },
    activeRuns: DEMO_RUNS.slice(0, 4),
    stageHealth: DEMO_STAGE_HEALTH,
    throughput: DEMO_THROUGHPUT,
    recentActivity: DEMO_ACTIVITY,
    recentAlerts: DEMO_ALERTS,
  }
}

export async function fetchDemoRuns(): Promise<DemoRun[]> {
  return DEMO_RUNS
}

export async function fetchDemoRunDetail(runId: string): Promise<DemoRunDetail> {
  const run = DEMO_RUNS.find((r) => r.id === runId) ?? DEMO_RUNS[0]
  return DemoRunDetailSchema.parse({
    run,
    qcSummary: {
      acceptedReads: Math.round(run.processedReads * 0.96),
      rejectedReads: Math.round(run.processedReads * 0.04),
      medianLengthBp: 3420,
      medianQScore: 14.2,
      queuedBatches: Math.max(0, run.totalBatches - run.completedBatches - (run.status === 'running' ? 2 : 0)),
      processingBatches: run.status === 'running' ? 2 : 0,
      completedBatches: run.completedBatches,
    },
    stages: DEMO_STAGE_HEALTH,
    throughput: DEMO_THROUGHPUT,
    batches: DEMO_BATCHES,
    manifest: {
      inputFilename: `${run.sampleCode.toLowerCase()}.fixture.fastq`,
      inputSha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      batchSizeReads: 250,
      pipelineVersion: '0.1.0-demo',
      toolVersions: [
        { name: 'fastq-replay-adapter', version: '0.1.0-demo', status: 'Simulated fixture' },
        { name: 'kraken2', version: 'not installed', status: 'Unavailable' },
        { name: 'minimap2', version: 'not installed', status: 'Unavailable' },
      ],
    },
  })
}

export async function fetchDemoSamples(workspace?: string): Promise<DemoSample[]> {
  if (!workspace || workspace === 'all') return DEMO_SAMPLES
  return DEMO_SAMPLES.filter((s) => s.workspace === workspace)
}

export async function fetchDemoSample(sampleId: string): Promise<DemoSample> {
  return DEMO_SAMPLES.find((s) => s.id === sampleId) ?? DEMO_SAMPLES[0]
}

export async function fetchDemoTaxonomy(sampleId: string): Promise<DemoTaxonFinding[]> {
  return DEMO_TAXONOMY.filter((t) => t.sampleId === sampleId)
}

export async function fetchDemoAmrFindings(sampleId?: string): Promise<DemoAmrFinding[]> {
  if (!sampleId) return DEMO_AMR_FINDINGS
  return DEMO_AMR_FINDINGS.filter((a) => a.sampleId === sampleId)
}

export async function fetchDemoSampleProvenance(sampleId: string): Promise<DemoProvenanceRecord | null> {
  return DEMO_PROVENANCE.find((p) => p.sampleId === sampleId) ?? null
}

export async function fetchDemoAlerts(): Promise<DemoAlert[]> {
  return DEMO_ALERTS
}

export async function fetchDemoAlert(alertId: string): Promise<DemoAlert> {
  return DEMO_ALERTS.find((a) => a.id === alertId) ?? DEMO_ALERTS[0]
}

export async function fetchDemoExperiments(): Promise<DemoExperiment[]> {
  return DEMO_EXPERIMENTS
}

export async function fetchDemoExperiment(experimentId: string): Promise<DemoExperiment> {
  return DEMO_EXPERIMENTS.find((e) => e.id === experimentId) ?? DEMO_EXPERIMENTS[0]
}

export async function fetchDemoReferences(): Promise<DemoToolReference[]> {
  return DEMO_REFERENCES
}
