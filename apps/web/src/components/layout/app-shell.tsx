import {
  Activity,
  AlertTriangle,
  Bell,
  Database,
  Dna,
  FlaskConical,
  GitBranch,
  LayoutDashboard,
  Menu,
  Moon,
  Settings,
  ShieldAlert,
  Sun,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { useTheme } from '@/app/theme-provider'
import { SourceModeBadge } from '@/components/data-display/status-badges'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface NavItem {
  label: string
  to: string
  icon: typeof LayoutDashboard
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Overview', to: '/overview', icon: LayoutDashboard },
  { label: 'Live Runs', to: '/runs', icon: Activity },
  { label: 'Samples', to: '/samples', icon: Dna },
  { label: 'AMR Analysis', to: '/amr', icon: ShieldAlert },
  { label: 'Strain Analysis', to: '/strains', icon: GitBranch },
  { label: 'Alerts & Evidence', to: '/alerts', icon: Bell },
  { label: 'Experiments', to: '/experiments', icon: FlaskConical },
  { label: 'References & Tools', to: '/references', icon: Database },
  { label: 'Settings', to: '/settings', icon: Settings },
]

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const { theme, toggleTheme } = useTheme()

  useEffect(() => {
    if (!mobileOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [mobileOpen])

  const navContent = (
    <nav aria-label="Primary navigation" className="flex flex-1 flex-col gap-1 px-3 py-3">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon
        return (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-surface-muted text-primary'
                  : 'text-foreground hover:bg-surface-muted',
              )
            }
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{item.label}</span>
          </NavLink>
        )
      })}
    </nav>
  )

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-border bg-surface lg:flex">
        <div className="flex h-13 items-center gap-2 border-b border-border px-4">
          <Dna className="h-5 w-5 text-primary" aria-hidden="true" />
          <span className="text-sm font-semibold tracking-tight">StreamGuard</span>
          <Badge tone="neutral" className="ml-auto font-mono text-[11px]">
            v0.1
          </Badge>
        </div>
        {navContent}
        <div className="border-t border-border p-3 text-xs text-muted-foreground">
          Local research prototype. Not for clinical diagnosis.
        </div>
      </aside>

      {/* Mobile / Tablet Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-foreground/25"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 flex w-64 flex-col border-r border-border bg-surface">
            <div className="flex h-13 items-center justify-between border-b border-border px-4">
              <span className="text-sm font-semibold">StreamGuard</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            {navContent}
          </aside>
        </div>
      )}

      {/* Main Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex min-h-13 flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-4 py-2">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileOpen}
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </Button>
            <span className="text-xs font-medium text-muted-foreground">
              Workspace: <strong className="text-foreground">local-research</strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SourceModeBadge mode="demo_data" />
            <Badge tone="neutral" title="Backend API is not connected in this UI foundation phase">
              <AlertTriangle className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
              <span>API: Disconnected</span>
            </Badge>
            <Button
              variant="secondary"
              size="sm"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
            >
              {theme === 'light' ? (
                <>
                  <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              ) : (
                <>
                  <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Light</span>
                </>
              )}
            </Button>
          </div>
        </header>

        <div
          role="status"
          className="border-b border-warning-border bg-warning-surface px-4 py-1.5 text-xs font-medium text-warning"
        >
          UI Foundation Shell — Backend API and sequencing workers are not connected yet. No live metrics are displayed.
        </div>

        <main id="main-content" className="flex-1" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  )
}
