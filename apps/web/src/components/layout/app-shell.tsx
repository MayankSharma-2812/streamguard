import {
  Activity,
  Bell,
  Database,
  Dna,
  FlaskConical,
  GitBranch,
  LayoutDashboard,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldAlert,
  Sun,
  X,
} from 'lucide-react'
import { useEffect } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { useTheme } from '@/app/theme-provider'
import { ConnectionStatus, SourceModeBadge } from '@/components/data-display/status-badges'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { WORKSPACES } from '@/lib/fixtures'
import { useBackendHealthQuery } from '@/lib/queries'
import { cn } from '@/lib/utils'
import { useShellStore } from '@/stores/shell-store'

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
  const {
    sidebarCollapsed,
    mobileDrawerOpen,
    selectedWorkspace,
    demoMode,
    toggleSidebarCollapsed,
    setMobileDrawerOpen,
    setSelectedWorkspace,
    setDemoMode,
  } = useShellStore()
  const { theme, toggleTheme } = useTheme()
  const healthQuery = useBackendHealthQuery()
  const connectionState = demoMode
    ? 'disconnected'
    : healthQuery.isSuccess
      ? 'connected'
      : healthQuery.isPending
        ? 'reconnecting'
        : 'disconnected'

  useEffect(() => {
    if (!mobileDrawerOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileDrawerOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [mobileDrawerOpen, setMobileDrawerOpen])

  const renderNav = (collapsed: boolean) => (
    <nav aria-label="Primary navigation" className="flex flex-1 flex-col gap-1 px-2.5 py-3">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon
        return (
          <NavLink
            key={item.to}
            to={item.to}
            title={collapsed ? item.label : undefined}
            aria-label={collapsed ? item.label : undefined}
            onClick={() => setMobileDrawerOpen(false)}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors',
                collapsed && 'justify-center px-2',
                isActive
                  ? 'bg-surface-muted text-primary'
                  : 'text-foreground hover:bg-surface-muted',
              )
            }
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span>{item.label}</span>}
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
      <aside
        className={cn(
          'hidden shrink-0 flex-col border-r border-border bg-surface transition-[width] lg:flex',
          sidebarCollapsed ? 'w-16' : 'w-60',
        )}
      >
        <div className="flex h-13 items-center justify-between gap-2 border-b border-border px-3">
          {!sidebarCollapsed && (
            <div className="flex items-center gap-2 pl-1">
              <Dna className="h-5 w-5 text-primary" aria-hidden="true" />
              <span className="text-sm font-semibold tracking-tight">StreamGuard</span>
              <Badge tone="neutral" className="font-mono text-[11px]">
                v0.1
              </Badge>
            </div>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={toggleSidebarCollapsed}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </Button>
        </div>
        {renderNav(sidebarCollapsed)}
        {!sidebarCollapsed && (
          <div className="border-t border-border p-3 text-xs text-muted-foreground">
            Local research prototype. Not for clinical diagnosis.
          </div>
        )}
      </aside>

      {/* Mobile / Tablet Drawer */}
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-foreground/25"
            onClick={() => setMobileDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 flex w-64 flex-col border-r border-border bg-surface">
            <div className="flex h-13 items-center justify-between border-b border-border px-4">
              <span className="text-sm font-semibold">StreamGuard</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close navigation menu"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            {renderNav(false)}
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
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileDrawerOpen}
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </Button>
            <label htmlFor="workspace-select" className="text-xs font-medium text-muted-foreground">
              Workspace:
            </label>
            <select
              id="workspace-select"
              value={selectedWorkspace}
              onChange={(e) => setSelectedWorkspace(e.target.value)}
              className="rounded-md border border-border bg-surface-muted px-2 py-1 text-xs font-medium text-foreground"
            >
              {WORKSPACES.map((ws) => (
                <option key={ws} value={ws}>
                  {ws}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {demoMode && <SourceModeBadge mode="demo_data" />}
            <ConnectionStatus state={connectionState} />
            <Button
              variant={demoMode ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setDemoMode(!demoMode)}
              aria-pressed={demoMode}
            >
              {demoMode ? 'Exit Demo Mode' : 'Demo Mode'}
            </Button>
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

        {demoMode ? (
          <div
            role="status"
            className="border-b border-warning-border bg-warning-surface px-4 py-1.5 text-xs font-medium text-warning"
          >
            DEMO DATA — Explicit demo mode active. Fixture data is isolated from live API responses.
          </div>
        ) : (
          healthQuery.isError && (
            <div
              role="alert"
              className="border-b border-danger-border bg-danger-surface px-4 py-1.5 text-xs font-medium text-danger"
            >
              Backend API unreachable ({healthQuery.error.message}). Live mode does not fall back to
              demo fixtures.
            </div>
          )
        )}

        <main id="main-content" className="flex-1" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  )
}
