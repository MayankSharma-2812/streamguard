# Prompt 14 — Variant tracking and later strain refinement

## Goal
Add a carefully scoped variant observation stage and define an offline/periodic strain reconstruction adapter.

## Scope
- Review `docs/07_BIOINFORMATICS_PIPELINE.md` and `docs/11_ALERT_EVIDENCE_MODEL.md`.
- Define input/reference requirements for variant observation.
- Store per-position reference/alternate alleles, depth, allele counts/frequency, quality filters, read IDs, and phasing/linkage evidence.
- Clearly represent uncallable/low-depth positions.
- Define an assembly/strain adapter boundary for future metaFlye/Strainy-style workflows.
- If integrating Strainy, verify current input contract: it requires a de novo metagenomic assembly and is a later refinement step, not a per-read streaming algorithm.

## Constraints
Do not invent variant findings or strain abundance. Do not infer a second strain from a single minor allele-frequency value. Do not claim host linkage from sample co-occurrence.

## Verification
Use a controlled mock/synthetic mixture with known truth, run sensitivity cases for read depth and sequencing error, and record which cases are inconclusive. Add tests for variant schema and uncertainty fields. Document the tool versions and limitations.
