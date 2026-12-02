import { create } from 'zustand'

export type DisplayDensity = 'comfortable' | 'compact'

interface ShellState {
  sidebarCollapsed: boolean
  mobileDrawerOpen: boolean
  selectedWorkspace: string
  density: DisplayDensity
  demoMode: boolean
  toggleSidebarCollapsed: () => void
  setMobileDrawerOpen: (open: boolean) => void
  setSelectedWorkspace: (workspace: string) => void
  setDensity: (density: DisplayDensity) => void
  setDemoMode: (demoMode: boolean) => void
}

export const useShellStore = create<ShellState>((set) => ({
  sidebarCollapsed: false,
  mobileDrawerOpen: false,
  selectedWorkspace: 'local-research',
  density: 'comfortable',
  demoMode: false,
  toggleSidebarCollapsed: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setMobileDrawerOpen: (open) => set({ mobileDrawerOpen: open }),
  setSelectedWorkspace: (workspace) => set({ selectedWorkspace: workspace }),
  setDensity: (density) => set({ density }),
  setDemoMode: (demoMode) => set({ demoMode }),
}))
