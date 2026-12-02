import { useState, type FormEvent } from 'react'
import { z } from 'zod'
import { useTheme } from '@/app/theme-provider'
import { PageContainer } from '@/components/layout/page-container'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useShellStore, type DisplayDensity } from '@/stores/shell-store'

const SettingsSchema = z.object({
  batchSizeReads: z.number().int().min(50, 'Minimum 50 reads/batch').max(5000, 'Maximum 5,000 reads/batch'),
  replaySpeedFactor: z.number().min(1, 'Minimum 1x').max(50, 'Maximum 50x'),
  workerConcurrency: z.number().int().min(1, 'Minimum 1 worker').max(8, 'Maximum 8 workers'),
})

export function SettingsPage() {
  const { theme, setTheme } = useTheme()
  const { density, setDensity } = useShellStore()

  const [batchSize, setBatchSize] = useState('250')
  const [replaySpeed, setReplaySpeed] = useState('5')
  const [concurrency, setConcurrency] = useState('2')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [savedNote, setSavedNote] = useState<string | null>(null)

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    setSavedNote(null)
    const parsed = SettingsSchema.safeParse({
      batchSizeReads: Number(batchSize),
      replaySpeedFactor: Number(replaySpeed),
      workerConcurrency: Number(concurrency),
    })

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {}
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form')
        nextErrors[key] = issue.message
      }
      setErrors(nextErrors)
      return
    }

    setErrors({})
    setSavedNote(
      'Local UI preferences validated. Backend worker & replay defaults are unchanged because the FastAPI settings API is disconnected.',
    )
  }

  return (
    <PageContainer
      title="Settings"
      description="Configure local UI preferences and inspect read-only storage and worker defaults."
      breadcrumbs={[{ label: 'StreamGuard', to: '/overview' }, { label: 'Settings' }]}
      actions={<Badge tone="neutral">API: Disconnected</Badge>}
    >
      <div className="rounded-xl border border-warning-border bg-warning-surface px-4 py-2.5 text-xs text-warning">
        <strong>Backend Scope Notice:</strong> Theme and display density apply immediately in your browser. Worker, replay, and storage settings do not alter backend behavior until the FastAPI settings API exists.
      </div>

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {/* Storage & Data Root (Read-only until API) */}
        <section className="rounded-xl border border-border bg-surface p-4">
          <h2 className="mb-3 text-sm font-semibold text-foreground">Data Root &amp; Policy Profile</h2>
          <dl className="grid gap-3 text-xs sm:grid-cols-3">
            <div>
              <dt className="text-muted-foreground">Configured Data Root</dt>
              <dd className="mt-0.5 font-mono text-foreground">./data (read-only)</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Artifact Root</dt>
              <dd className="mt-0.5 font-mono text-foreground">./artifacts (read-only)</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Evidence Policy Version</dt>
              <dd className="mt-0.5 font-mono text-foreground">policy-v1.0 (uncalibrated demo)</dd>
            </div>
          </dl>
        </section>

        {/* Replay & Worker Defaults */}
        <section className="rounded-xl border border-border bg-surface p-4">
          <h2 className="mb-3 text-sm font-semibold text-foreground">
            Replay &amp; Worker Defaults (Local Draft Only)
          </h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="batch-size-input" className="block text-xs font-medium text-foreground">
                Default Batch Size (reads)
              </label>
              <input
                id="batch-size-input"
                type="number"
                value={batchSize}
                onChange={(e) => setBatchSize(e.target.value)}
                aria-invalid={Boolean(errors.batchSizeReads)}
                aria-describedby={errors.batchSizeReads ? 'batch-size-error' : undefined}
                className="mt-1 h-9 w-full rounded-md border border-border bg-background px-2.5 font-mono text-xs text-foreground"
              />
              {errors.batchSizeReads && (
                <p id="batch-size-error" className="mt-1 text-xs text-danger">
                  {errors.batchSizeReads}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="replay-speed-input" className="block text-xs font-medium text-foreground">
                Replay Speed Factor (x)
              </label>
              <input
                id="replay-speed-input"
                type="number"
                value={replaySpeed}
                onChange={(e) => setReplaySpeed(e.target.value)}
                aria-invalid={Boolean(errors.replaySpeedFactor)}
                aria-describedby={errors.replaySpeedFactor ? 'replay-speed-error' : undefined}
                className="mt-1 h-9 w-full rounded-md border border-border bg-background px-2.5 font-mono text-xs text-foreground"
              />
              {errors.replaySpeedFactor && (
                <p id="replay-speed-error" className="mt-1 text-xs text-danger">
                  {errors.replaySpeedFactor}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="concurrency-input" className="block text-xs font-medium text-foreground">
                Worker Concurrency
              </label>
              <input
                id="concurrency-input"
                type="number"
                value={concurrency}
                onChange={(e) => setConcurrency(e.target.value)}
                aria-invalid={Boolean(errors.workerConcurrency)}
                aria-describedby={errors.workerConcurrency ? 'concurrency-error' : undefined}
                className="mt-1 h-9 w-full rounded-md border border-border bg-background px-2.5 font-mono text-xs text-foreground"
              />
              {errors.workerConcurrency && (
                <p id="concurrency-error" className="mt-1 text-xs text-danger">
                  {errors.workerConcurrency}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Appearance & Density */}
        <section className="rounded-xl border border-border bg-surface p-4">
          <h2 className="mb-3 text-sm font-semibold text-foreground">Appearance &amp; Display Density</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="theme-select" className="block text-xs font-medium text-foreground">
                Theme
              </label>
              <select
                id="theme-select"
                value={theme}
                onChange={(e) => setTheme(e.target.value === 'dark' ? 'dark' : 'light')}
                className="mt-1 h-9 w-full rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
              >
                <option value="light">Light (Default)</option>
                <option value="dark">Dark (Graphite)</option>
              </select>
            </div>

            <div>
              <label htmlFor="density-select" className="block text-xs font-medium text-foreground">
                Table Display Density
              </label>
              <select
                id="density-select"
                value={density}
                onChange={(e) => setDensity(e.target.value as DisplayDensity)}
                className="mt-1 h-9 w-full rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
              >
                <option value="comfortable">Comfortable (Default)</option>
                <option value="compact">Compact</option>
              </select>
            </div>
          </div>
        </section>

        {savedNote && (
          <div
            role="status"
            className="rounded-xl border border-success-border bg-success-surface px-4 py-2.5 text-xs text-success"
          >
            {savedNote}
          </div>
        )}

        <div className="flex items-center gap-2">
          <Button type="submit" variant="primary">
            Validate &amp; Save Local Preferences
          </Button>
        </div>
      </form>
    </PageContainer>
  )
}
