import { z } from 'zod'

export const EvidenceStateSchema = z.enum([
  'observed',
  'candidate',
  'supported',
  'validated',
  'not_assessed',
])

export type EvidenceState = z.infer<typeof EvidenceStateSchema>

export const DemoRunSchema = z.object({
  id: z.string(),
  runCode: z.string(),
  sampleId: z.string(),
  sampleCode: z.string(),
  sourceMode: z.enum(['demo_data', 'simulated_replay', 'file_import', 'live_device']),
  status: z.enum(['healthy', 'running', 'candidate', 'failed', 'not_assessed']),
  isDemoFixture: z.literal(true),
})

export type DemoRun = z.infer<typeof DemoRunSchema>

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

const DEMO_RUNS = DemoRunSchema.array().parse([
  {
    id: 'demo-run-001',
    runCode: 'DEMO-SIM-001',
    sampleId: 'demo-sample-001',
    sampleCode: 'DEMO-WW-01',
    sourceMode: 'simulated_replay',
    status: 'running',
    isDemoFixture: true,
  },
  {
    id: 'demo-run-002',
    runCode: 'DEMO-FILE-002',
    sampleId: 'demo-sample-002',
    sampleCode: 'DEMO-ZYMO-01',
    sourceMode: 'demo_data',
    status: 'healthy',
    isDemoFixture: true,
  },
])

const DEMO_SAMPLES = DemoSampleSchema.array().parse([
  {
    id: 'demo-sample-001',
    sampleCode: 'DEMO-WW-01',
    sourceType: 'wastewater',
    workspace: 'local-research',
    isDemoFixture: true,
  },
  {
    id: 'demo-sample-002',
    sampleCode: 'DEMO-ZYMO-01',
    sourceType: 'mock_community',
    workspace: 'mock-community-eval',
    isDemoFixture: true,
  },
])

const DEMO_ALERTS = DemoAlertSchema.array().parse([
  {
    id: 'demo-alert-001',
    title: 'DEMO candidate sequence marker example',
    category: 'amr_marker',
    evidenceState: 'candidate',
    severity: 'medium',
    acknowledgement: 'open',
    sampleCode: 'DEMO-WW-01',
    isDemoFixture: true,
  },
  {
    id: 'demo-alert-002',
    title: 'DEMO observed taxon signal example',
    category: 'taxon_signal',
    evidenceState: 'observed',
    severity: 'low',
    acknowledgement: 'acknowledged',
    sampleCode: 'DEMO-ZYMO-01',
    isDemoFixture: true,
  },
])

const DEMO_EXPERIMENTS = DemoExperimentSchema.array().parse([
  {
    id: 'demo-exp-001',
    name: 'DEMO ZymoBIOMICS incremental checkpoint check',
    datasetRef: 'PRJNA804004 (placeholder fixture)',
    status: 'not_assessed',
    isDemoFixture: true,
  },
])

export const WORKSPACES = ['local-research', 'mock-community-eval'] as const

export async function fetchDemoRuns(): Promise<DemoRun[]> {
  return DEMO_RUNS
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
