import { Database, FlaskConical, HardDrive, Radio } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

export type DataSourceMode = 'demo_data' | 'simulated_replay' | 'file_import' | 'live_device'

export type OperationalStatus = 'healthy' | 'running' | 'candidate' | 'failed' | 'not_assessed'

const SOURCE_CONFIG: Record<
  DataSourceMode,
  { label: string; tone: 'warning' | 'info' | 'neutral' | 'success'; icon: typeof FlaskConical }
> = {
  demo_data: {
    label: 'DEMO DATA',
    tone: 'warning',
    icon: FlaskConical,
  },
  simulated_replay: {
    label: 'SIMULATED REPLAY',
    tone: 'info',
    icon: Radio,
  },
  file_import: {
    label: 'FILE IMPORT',
    tone: 'neutral',
    icon: HardDrive,
  },
  live_device: {
    label: 'LIVE DEVICE',
    tone: 'success',
    icon: Database,
  },
}

const STATUS_CONFIG: Record<
  OperationalStatus,
  { label: string; tone: 'success' | 'info' | 'warning' | 'danger' | 'neutral' }
> = {
  healthy: { label: 'Completed / Healthy', tone: 'success' },
  running: { label: 'Running', tone: 'info' },
  candidate: { label: 'Candidate / Review needed', tone: 'warning' },
  failed: { label: 'Failed', tone: 'danger' },
  not_assessed: { label: 'Not assessed', tone: 'neutral' },
}

export function SourceModeBadge({ mode }: { mode: DataSourceMode }) {
  const cfg = SOURCE_CONFIG[mode]
  const Icon = cfg.icon
  return (
    <Badge tone={cfg.tone} data-testid={`source-mode-${mode}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </Badge>
  )
}

export function StatusBadge({ status }: { status: OperationalStatus }) {
  const cfg = STATUS_CONFIG[status]
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>
}
