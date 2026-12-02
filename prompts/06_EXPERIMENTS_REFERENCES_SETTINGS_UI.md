# Prompt 06 — Experiments, reference tools, and settings UI

## Goal
Complete the remaining frontend workspace views in a coherent research-console style.

## Scope
- Experiments list/detail: dataset metadata, replay profile, checkpoints, batch-vs-incremental comparison, metrics, run manifest export.
- Reference/Tools: tool names, versions, binary availability, reference release/checksum, validation date. Never download automatically.
- Settings: data root status, replay defaults, worker/resource profile, display density, theme, export/logging settings.

## Data honesty
Metrics without labelled ground truth must be marked unavailable/not measured. Do not substitute sample values in non-demo mode. Any fixture must show DEMO.

## Verification
Add form validation and interaction tests. Ensure no setting changes backend behavior unless an API exists. Run type-check, lint, unit tests, and E2E smoke checks.
