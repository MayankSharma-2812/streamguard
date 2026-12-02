# 15 — Implementation roadmap

## Phase 0 — Repository and design foundation

Deliverables:
- Project structure, workspace rules, architecture decision records.
- Design tokens, app shell, responsive navigation.
- Static page skeletons with clearly labelled design fixtures only.

Exit criteria: UI shell is coherent, usable, responsive, keyboard-accessible, and aligned with UX spec.

## Phase 1 — Frontend vertical slice

Deliverables:
- Overview, runs, run detail, samples, AMR, alerts, experiments, settings screens.
- Typed fixture adapters marked as demo data.
- Loading/empty/error/disconnected states.
- ECharts charts and TanStack tables with table alternatives.

Exit criteria: all core navigation and interactions work; no fake actions; Playwright smoke tests pass.

## Phase 2 — Backend foundation

Deliverables:
- FastAPI app, PostgreSQL, SQLAlchemy models, Alembic migrations.
- REST schemas/endpoints, structured logs, health/readiness endpoints.
- Redis Streams setup and event envelope.

Exit criteria: API integration tests pass; schema migration and reset documented.

## Phase 3 — FASTQ ingestion and replay

Deliverables:
- Artifact registration/upload within local data root.
- Incremental FASTQ parser and batcher.
- Replay controls, Redis Stream publishing, idempotency, restart/retry behavior.
- SSE run events.

Exit criteria: deterministic replay and no duplicate cumulative counts after worker restart.

## Phase 4 — QC and analysis adapters

Deliverables:
- QC parser/summary.
- Tool availability/configuration status.
- Kraken2 adapter for test dataset after suitability validation.
- AMR candidate alignment adapter against a curated, versioned reference subset.
- Provenance on each stage.

Exit criteria: small controlled fixture produces reproducible, inspectable results. Unavailable tools fail transparently.

## Phase 5 — Evidence policy and alert UX

Deliverables:
- Evidence states and policy configuration versions.
- Alert/evidence API.
- Evidence detail drawer and alert history.
- State transitions recorded with provenance.

Exit criteria: candidate/support/validated semantics are consistent; no outbreak or phenotype overclaim.

## Phase 6 — Benchmarking and reproducibility

Deliverables:
- Dataset manifest and experiment model.
- Batch vs incremental comparison.
- Metric calculations and exports.
- Run manifest download.

Exit criteria: repeat runs can be compared and all scientific claims trace to an experiment record.

## Phase 7 — Advanced strain analysis

Deliverables:
- Validated variant observation pipeline.
- Assembly integration where compute permits.
- Strainy evaluation using a suitable assembly and long-read data.

Exit criteria: report strain reconstruction performance against controlled truth; do not claim streaming reconstruction if analysis is periodic/offline.

## Phase 8 — Instrument integration

Deliverables:
- POD5 artifact intake and Dorado adapter.
- MinKNOW output directory adapter or official API integration after device/API access is confirmed.
- Device/source health, instrument timestamps, and provenance.

Exit criteria: demonstrate on actual device output and preserve distinction between instrument time and replay time.

## Priority ordering

Do not start with POD5, strain reconstruction, cloud deployment, auth, or complex outbreak inference. The first useful vertical slice is FASTQ → deterministic batches → QC/taxonomy/AMR adapter contracts → evidence UI.
