# Prompt 04 — Sample explorer, taxonomy, and AMR UI

## Goal
Create a scientifically legible Sample Explorer with taxonomy and AMR evidence views.

## Scope
Implement sample summary, taxonomy table, AMR findings table, provenance details, filtering, sorting, and finding detail drawers. Follow `docs/03_UX_UI_SPEC.md`, `docs/09_DATA_MODEL.md`, and `docs/11_ALERT_EVIDENCE_MODEL.md`.

## AMR table fields
Gene/marker, accession, resistance class/mechanism, evidence state, identity, aligned coverage, supporting reads, evidence level (read/contig/genome/isolate), host-linkage status, tool/database version, checkpoint.

## Scientific constraints
- Gene presence is not phenotypic resistance.
- Sample-level co-occurrence is not host linkage.
- Taxonomy is not always species-resolved; show the rank supported by evidence.
- Do not display fabricated gene calls or sample abundance values. Fixture content must be marked DEMO.
- If a stage is not configured, show Not configured / Not available instead of an empty “no findings” result.

## Verification
Add component and interaction tests. Verify long identifiers, empty states, evidence drawer details, accessibility labels, and responsive tables. Run all frontend checks.
