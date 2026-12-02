# Frontend rules

- Follow `docs/03_UX_UI_SPEC.md`, `docs/04_DESIGN_SYSTEM.md`, and `docs/05_FRONTEND_ARCHITECTURE.md`.
- Use TypeScript strict mode. Avoid `any`; validate external data at runtime.
- Keep server state in TanStack Query. Use Zustand only for small client UI state such as panel state or temporary selections.
- Use shared design tokens and shared UI primitives. Do not hand-roll a second design system.
- Use ECharts for time series/heatmaps where justified; avoid 3D charts and ornamental visuals.
- Use TanStack Table for data grids; virtualize only when row volume makes it necessary.
- Do not poll aggressively. Prefer SSE for run events and refetch authoritative query data after meaningful events.
- Keep live views resilient to reconnects, duplicate events, stale data, slow networks, and backend restarts.
- Verify at 1440px, 1024px, 768px, and 390px widths, keyboard-only operation, and reduced-motion preferences.
