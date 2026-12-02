# Prompt 16 — End-to-end validation, UX polish, and release readiness

## Goal
Audit StreamGuard against its requirements and produce an evidence-backed release-readiness report.

## Scope
- Trace every PRD acceptance criterion to an implementation and test.
- Run frontend lint/type-check/unit/E2E tests.
- Run backend lint/type-check/unit/integration tests.
- Run migration checks and Docker Compose startup/health checks.
- Test the smallest end-to-end FASTQ replay from input to QC result/event/UI.
- Test worker crash/retry and duplicate prevention.
- Test SSE reconnect and authoritative state reconciliation.
- Test responsive widths 1440, 1024, 768, 390 px and keyboard accessibility.
- Review labels to ensure demo/replay/device modes are distinct.
- Search UI copy and API outputs for unsupported clinical, phenotype, host-linkage, outbreak, and performance claims.
- Update docs with actual supported capabilities and known limitations.

## Constraints
Do not hide failing tests or remove tests to get a green build. Do not claim live MinKNOW/POD5 support unless exercised on actual compatible instrument output. Do not claim research performance until a benchmark experiment has been run.

## Verification
Return a checklist with pass/fail/not tested for every criterion, exact commands and outputs, screenshots for key views, known issues, and a prioritized next-step list.
