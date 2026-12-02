# Prompt 05 — Strain analysis and evidence/alert UI

## Goal
Build honest, evidence-first strain and alert experiences.

## Scope
- Strain Analysis page: variant frequency table/plot, coverage, haplotype linkage status, uncertainty, method and provenance. If no validated variant data exists, show a well-designed not-configured state.
- Alert list: category, evidence state, operational severity, acknowledgement state, sample/run, timestamp.
- Alert detail: direct observation, inference, supporting evidence, missing/contradictory evidence, threshold/config version, database/tool versions, state history.
- Keep evidence state separate from operational severity and acknowledgement.

## Constraints
Do not create a “confirmed outbreak” banner. Do not show precise strain fractions without real method output and uncertainty. Do not invent probability scores. Do not allow acknowledging an alert to change its evidence state.

## Verification
Test filters, state badges, acknowledgement behavior (fixture-only until API exists), empty/not-configured states, keyboard drawer behavior, and browser navigation. Run tests and report results.
