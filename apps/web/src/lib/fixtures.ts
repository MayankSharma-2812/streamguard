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
  isDemoFixture: z.literal(true),
})
export type DemoSample = z.infer<typeof DemoSampleSchema>

export const DemoAlertSchema = z.object({
  id: z.string(),
  title: z.string(),
  category: z.enum(['amr_marker', 'taxon_signal', 'strain_signal']),
  evidenceState: EvidenceStateSchema,
  severity: z.enum(['low', 'medium', 'high']),
  acknowledgement: z.enum(['open', 'acknowledged']),
  sampleCode: z.string(),
  isDemoFixture: z.literal(true),
})
export type DemoAlert = z.infer<typeof DemoAlertSchema>

export const DemoExperimentSchema = z.object({
  id: z.string(),
  name: z.string(),
  datasetRef: z.string(),
  status: z.enum(['healthy', 'running', 'not_assessed']),
  isDemoFixture: z.literal(true),
})
export type DemoExperiment = z.infer<typeof DemoExperimentSchema>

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
  { id: 'demo-sample-001', sampleCode: 'DEMO-WW-01', sourceType: 'wastewater', workspace: 'local-research', isDemoFixture: true },
  { id: 'demo-sample-002', sampleCode: 'DEMO-ZYMO-01', sourceType: 'mock_community', workspace: 'mock-community-eval', isDemoFixture: true },
])

const DEMO_ALERTS = DemoAlertSchema.array().parse([
  { id: 'demo-alert-001', title: 'DEMO candidate sequence marker example', category: 'amr_marker', evidenceState: 'candidate', severity: 'medium', acknowledgement: 'open', sampleCode: 'DEMO-WW-01', isDemoFixture: true },
  { id: 'demo-alert-002', title: 'DEMO observed taxon signal example', category: 'taxon_signal', evidenceState: 'observed', severity: 'low', acknowledgement: 'acknowledged', sampleCode: 'DEMO-ZYMO-01', isDemoFixture: true },
])

const DEMO_EXPERIMENTS = DemoExperimentSchema.array().parse([
  { id: 'demo-exp-001', name: 'DEMO ZymoBIOMICS incremental checkpoint check', datasetRef: 'PRJNA804004 (placeholder fixture)', status: 'not_assessed', isDemoFixture: true },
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

export async function fetchDemoAlerts(): Promise<DemoAlert[]> {
  return DEMO_ALERTS
}

export async function fetchDemoExperiments(): Promise<DemoExperiment[]> {
  return DEMO_EXPERIMENTS
}
