import {
  AlertTriangle,
  CheckCircle2,
  Database,
  FlaskConical,
  HardDrive,
  Radio,
  RefreshCw,
  WifiOff,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import type { EvidenceState } from '@/lib/fixtures'

export type DataSourceMode = 'demo_data' | 'simulated_replay' | 'file_import' | 'live_device'
export type OperationalStatus = 'healthy' | 'running' | 'candidate' | 'failed' | 'not_assessed'
export type ConnectionState = 'connected' | 'reconnecting' | 'disconnected'

const SOURCE_CONFIG: Record<
  DataSourceMode,
  { label: string; tone: 'warning' | 'info' | 'neutral' | 'success'; icon: typeof FlaskConical }
> = {
  demo_data: { label: 'DEMO DATA', tone: 'warning', icon: FlaskConical },
  simulated_replay: { label: 'SIMULATED REPLAY', tone: 'info', icon: Radio },
  file_import: { label: 'FILE IMPORT', tone: 'neutral', icon: HardDrive },
  live_device: { label: 'LIVE DEVICE', tone: 'success', icon: Database },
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

const EVIDENCE_CONFIG: Record<
  EvidenceState,
  { label: string; tone: 'neutral' | 'warning' | 'info' | 'success' }
> = {
  observed: { label: 'Observed', tone: 'neutral' },
  candidate: { label: 'Candidate', tone: 'warning' },
  supported: { label: 'Supported', tone: 'info' },
  validated: { label: 'Validated (Protocol)', tone: 'success' },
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

export function EvidenceStateBadge({ state }: { state: EvidenceState }) {
  const cfg = EVIDENCE_CONFIG[state]
  return (
    <Badge tone={cfg.tone} data-testid={`evidence-state-${state}`}>
      {cfg.label}
    </Badge>
  )
}

export function ConnectionStatus({
  state,
  lastUpdated,
}: {
  state: ConnectionState
  lastUpdated?: string
}) {
  if (state === 'connected') {
    return (
      <Badge tone="success" data-testid="connection-status">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>SSE: Connected{lastUpdated ? ` · ${lastUpdated}` : ''}</span>
      </Badge>
    )
  }
  if (state === 'reconnecting') {
    return (
      <Badge tone="warning" data-testid="connection-status">
        <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>SSE: Reconnecting</span>
      </Badge>
    )
  }
  return (
    <Badge
      tone="neutral"
      data-testid="connection-status"
      title="Backend API/SSE is not connected in this demo-fixture shell"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0 text-warning" aria-hidden="true" />
      <span>API: Disconnected</span>
    </Badge>
  )
}

export { AlertTriangle }
