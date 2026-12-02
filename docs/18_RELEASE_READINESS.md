# 18 — Release Readiness & Verification Audit

**Date:** 2026-12-02  
**Branch / Baseline:** `main` + Prompt 16 audit (`chore/release-readiness-audit`)  
**Scope:** End-to-end validation of StreamGuard MVP across frontend, backend, database migrations, Redis Streams workers, scientific integrity boundaries, and responsive/accessibility checks.

---

## 1. PRD Acceptance Criteria Traceability

| Criterion | Implementation | Verification Evidence | Status |
|---|---|---|---|
| Bounded FASTQ / gzip parsing & deterministic replay | `apps/api/app/services/fastq.py`, `replay.py` | `tests/test_fastq_replay.py` (4 tests) | **PASS** |
| Idempotent QC worker & summary contract | `apps/api/app/services/qc.py`, `workers/qc_worker.py` | `tests/test_qc_worker.py` (3 tests) | **PASS** |
| Modular taxonomy adapter (`Kraken2`) with honest unavailable states | `apps/api/app/adapters/taxonomy.py`, `workers/taxonomy_worker.py` | `tests/test_taxonomy_adapter.py` (3 tests) | **PASS (fixture/unavailable; CLI not installed)** |
| AMR candidate evidence (`minimap2 -x map-ont`) + confirmatory boundaries | `apps/api/app/adapters/amr.py`, `amr_catalog.py`, `amr_confirmatory.py` | `tests/test_amr_adapter.py` (3 tests) | **PASS (fixture/unavailable; CLI not installed)** |
| Cumulative evidence & cautious alert policy | `apps/api/app/services/evidence_policy.py` | `tests/test_evidence_policy.py` (3 synthetic tests) | **PASS** |
| Variant observation & offline Strainy assembly boundary | `apps/api/app/services/variants.py`, `adapters/strain.py` | `tests/test_variant_strain.py` (3 synthetic tests) | **PASS (fixture/unavailable; CLI not installed)** |
| Typed API contracts, SSE cursor, path traversal guard | `apps/api/app/api/runs.py`, `services/events.py`, `services/artifacts.py` | `tests/test_api_contracts.py` (3 tests) | **PASS** |
| Relational schema & Alembic migrations | `apps/api/alembic/versions/*` | `alembic current` (`daf1bc1d95c4 (head)`), `tests/test_foundation.py` (3 tests) | **PASS** |
| Live API frontend integration + explicit Demo Mode isolation | `apps/web/src/lib/api-client.ts`, `queries.ts`, `use-run-events.ts`, `AppShell` | `src/test/live-api.test.tsx` (4 tests), `e2e/shell.spec.ts` (9 E2E tests) | **PASS** |
| Responsive widths (1440, 1024, 768, 390 px) & keyboard accessibility | `AppShell`, `DetailDrawer`, `DataTable` | `e2e/shell.spec.ts` (viewport overflow & Escape drawer tests) | **PASS** |
| Live MinKNOW / POD5 instrument integration | Deferred (Phase 2) | N/A — not claimed | **NOT TESTED (out of MVP scope)** |
| Labelled mock-community benchmark performance | Deferred until real DBs + tools installed | N/A — not claimed | **NOT TESTED (no fabricated metrics)** |

---

## 2. Executed Verification Commands & Observed Results

### Backend (`apps/api`)
- `.venv/bin/ruff format --check .` → `57 files already formatted` (exit 0)
- `.venv/bin/ruff check .` → `All checks passed!` (exit 0)
- `.venv/bin/mypy .` → `Success: no issues found in 57 source files` (exit 0)
- `.venv/bin/alembic current` → `daf1bc1d95c4 (head)` (exit 0)
- `.venv/bin/pytest -v` → `25 passed, 1 warning in 1.43s` (exit 0)

### Infrastructure & Live API Health
- `docker compose -f infra/docker-compose.yml ps` → `streamguard-postgres` (`Up, healthy`), `streamguard-redis` (`Up, healthy`)
- `GET /api/v1/health` → `{"status":"ok","environment":"development"}` (HTTP 200)
- `GET /api/v1/ready` → `{"status":"ready","database":"ok","redis":"ok"}` (HTTP 200)

### Frontend (`apps/web`)
- `npm run lint` (`oxlint`) → `0 errors` (3 non-blocking React Compiler warnings)
- `npm run typecheck` (`tsc -b --noEmit`) → exit 0
- `npm run build` (`tsc -b && vite build`) → `dist/assets/index-*.js` built in 720ms (exit 0)
- `npm test -- --run` (`vitest`) → `5 test files, 18 passed` (exit 0)
- `npm run test:e2e` (`playwright test`) → `9 passed (5.8s)` across `1440`, `1024`, `768`, `390` px viewports, keyboard `Escape` drawer close, theme persistence, and backend-unavailable error isolation.

---

## 3. Scientific & Copy Audit

- Searched `apps/web/src` and `apps/api/app` for `outbreak confirmed`, `clinical diagnosis`, and `phenotypic resistance confirmed`: zero unsupported claims found (`app-shell.tsx` explicitly states `"Local research prototype. Not for clinical diagnosis."`).
- Demo fixtures are isolated behind an explicit `Demo Mode` toggle (`demoMode: false` by default) and labeled `DEMO DATA`.
- Missing binaries (`kraken2`, `minimap2`, `flye`, `strainy`) report `tool_unavailable` rather than fabricating results.

---

## 4. Known Issues & Prioritized Next Steps

1. **Install & benchmark bioinformatics binaries (`minimap2`, `kraken2`, `flye`, `strainy`)** in a dedicated worker container image and run controlled ZymoBIOMICS (`PRJNA804004`) benchmarks before enabling `validated` protocol transitions.
2. **Wire interactive Run Creation / Replay UI (`NewRunPage`)** to `POST /api/v1/runs`, `POST /api/v1/artifacts`, and `POST /api/v1/runs/{run_id}/replay` so users can launch simulated replays directly from the browser.
3. **Add `cross_sample_signal` aggregation** in `evidence_policy.py` once multi-sample metadata linkage is established.
4. **Code-split Vite bundle** (`echarts` lazy import) to eliminate the >500 kB chunk warning.
