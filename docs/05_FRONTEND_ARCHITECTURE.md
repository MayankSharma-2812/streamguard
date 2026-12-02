# 05 — Frontend architecture

## Recommended stack

- React + TypeScript + Vite.
- Tailwind CSS v4 and current shadcn/ui Vite setup.
- Use the primitive base selected during current shadcn initialization; keep all primitives behind local shared components.
- React Router for route-level navigation.
- TanStack Query for server state, caching, refetching, and mutation lifecycle.
- Zustand only for small cross-screen UI state.
- TanStack Table for table state and rendering; add TanStack Virtual only when measured row counts require it.
- Apache ECharts for time series, stacked charts, heatmaps, and high-volume charting.
- React Hook Form + Zod for validated forms.
- Lucide React for icons.
- Vitest + React Testing Library; Playwright for E2E; axe checks for accessibility where possible.

Do not pin versions based on this document. At setup time, use current compatible stable releases, commit the lockfile, and record the chosen versions.

## Application route map

```text
/
├── /overview
├── /runs
│   ├── /new
│   └── /:runId
├── /samples
│   └── /:sampleId
│       ├── /taxonomy
│       ├── /amr
│       ├── /variants
│       └── /provenance
├── /amr
├── /strains
├── /alerts
│   └── /:alertId
├── /experiments
│   └── /:experimentId
├── /references
└── /settings
```

## Suggested source structure

```text
apps/web/src/
├── app/                 # router, providers, app shell
├── components/
│   ├── ui/              # shared shadcn-based components
│   ├── layout/
│   ├── data-display/
│   ├── charts/
│   └── feedback/
├── features/
│   ├── overview/
│   ├── runs/
│   ├── samples/
│   ├── taxonomy/
│   ├── amr/
│   ├── strains/
│   ├── alerts/
│   ├── experiments/
│   └── references/
├── lib/                 # API client, schema validation, date/format helpers
├── hooks/
├── styles/
└── test/
```

## Data-flow rules

- API responses are runtime-validated at the boundary (Zod schemas generated or maintained from the API contract).
- TanStack Query owns server data. Do not duplicate API entities in Zustand.
- SSE events are transport notifications, not the sole source of truth. After an event, update/invalidate only the relevant query keys, then reconcile from REST endpoints.
- Use `Last-Event-ID` or an equivalent cursor where supported. Handle event duplication and reconnect.
- Keep chart data in normalized shapes and aggregate at the backend for large runs. Do not send millions of per-read records to the browser.
- Provide CSV/TSV downloads for data views where meaningful.

## Error and loading strategy

- Route-level error boundaries.
- Query errors include retry and correlation ID.
- Loading skeletons preserve layout.
- Partial/empty states explain whether no data exists or analysis has not reached that stage.
- Disconnected SSE state displays last event time and reconnecting status.

## Performance

- Lazy-load heavy route bundles and chart modules.
- Avoid re-rendering the entire dashboard for each incoming event; batch UI updates at a controlled interval.
- Use server-side pagination/filtering for large tables.
- Virtualize long tables only where profiling justifies it.
- Memoize expensive transformations, not everything by default.
- Keep FASTQ parsing and scientific computation out of the browser.

## Frontend definition of done

- All routes are navigable and have real page-level states.
- No inert buttons or dead links.
- Demo mode is explicit and cannot be mistaken for live data.
- Core workflows work with keyboard navigation.
- Layout passes viewport checks at 1440, 1024, 768, and 390 px.
- Type check, lint, component tests, and Playwright smoke tests pass.
