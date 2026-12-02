import { AlertCircle, Inbox, RefreshCw } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-xl border border-border bg-surface p-5">
      <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <Inbox className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        <span>{title}</span>
      </div>
      <p className="text-sm text-muted-foreground">{description}</p>
      {action && <div className="mt-1">{action}</div>}
    </div>
  )
}

export function LoadingState({ label = 'Loading view data...' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="space-y-3 rounded-xl border border-border bg-surface p-5"
    >
      <div className="h-4 w-48 rounded bg-surface-muted" />
      <div className="h-3 w-full max-w-xl rounded bg-surface-muted" />
      <div className="h-3 w-2/3 max-w-md rounded bg-surface-muted" />
      <span className="sr-only">{label}</span>
    </div>
  )
}

export function ErrorState({
  title = 'Unable to load view',
  message,
  correlationId,
  onRetry,
}: {
  title?: string
  message: string
  correlationId?: string
  onRetry?: () => void
}) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-danger-border bg-danger-surface p-5 text-danger"
    >
      <div className="flex items-center gap-2 text-sm font-semibold">
        <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{title}</span>
      </div>
      <p className="mt-1 text-sm text-foreground">{message}</p>
      {correlationId && (
        <p className="mt-1 font-mono text-xs text-muted-foreground">
          Correlation ID: {correlationId}
        </p>
      )}
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} className="mt-3">
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Retry</span>
        </Button>
      )}
    </div>
  )
}
