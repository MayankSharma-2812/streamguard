# Prompt 03 — Overview and live run monitor UI

## Goal
Build the Overview and Live Run Monitor as the highest-quality operational views in StreamGuard.

## Scope
Follow `docs/03_UX_UI_SPEC.md`. Implement:
- Overview: active runs, real data-backed operational summaries, throughput, pipeline health, recent activity, alert preview.
- Run list with search/filter/sort/pagination.
- Run detail: run identity/source mode/status, throughput and cumulative-read charts, QC summary, batch timeline/table, stage status, provenance tab, replay indicator.
- ECharts for charts and TanStack Table for batch/run tables.

## Data rules
Use typed fixtures only while backend is unavailable. Label the entire fixture context as DEMO. Do not show arbitrary changing numbers. Charts must include units, legend, selected time range, and table/export alternative.

## Interactions
Run detail opens from a row. Filters and sort work. Pause/stop actions are enabled only if the matching backend capability exists; otherwise show disabled state with reason. Simulated replay must never appear as connected instrument data.

## Verification
Test sorting/filtering, empty/loading/error states, responsive behavior, chart accessibility fallback, and browser navigation. Run type-check, lint, tests, and Playwright smoke checks.
