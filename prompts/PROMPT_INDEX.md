# Antigravity prompt index

Run one prompt at a time, in order. Keep `AGENTS.md` and `.agents/rules/` in the workspace root.

| # | Prompt | Output |
|---:|---|---|
| 00 | Start here | Repository audit and implementation plan; no code |
| 00A | UI/UX concept review | Screen blueprint and interaction map; no production code |
| 01 | UI foundation | Design tokens, component foundation, shell |
| 02 | Frontend shell | Responsive navigation and route skeletons |
| 03 | Overview and run monitor | Operational dashboard and run workspace |
| 04 | Samples, taxonomy, AMR UI | Scientific data explorer |
| 05 | Strains, alerts, evidence UI | Evidence-first review interface |
| 06 | Experiments, references, settings | Research/operations screens |
| 07 | Backend foundation | FastAPI, database, migrations, local services |
| 08 | API and events | REST schemas and SSE |
| 09 | FASTQ replay | Incremental parser, batching, queue, idempotency |
| 10 | QC worker | First real analysis stage |
| 11 | Taxonomy adapter | Versioned classifier integration |
| 12 | AMR evidence adapter | Candidate gene evidence |
| 13 | Evidence and alerts | Cumulative evidence policy |
| 14 | Strain refinement | Variant/strain analysis extension |
| 15 | Frontend/API integration | Real data replaces fixtures |
| 16 | E2E and polish | Requirements traceability and release report |

## How to use

1. Open the extracted project folder in Antigravity.
2. Paste `00_START_HERE.md` content as the first task.
3. Review its plan. Correct scope before implementation.
4. Execute the next prompt only after the previous stage passes its verification.
5. Ask Antigravity to update `docs/17_DECISIONS.md` when an implementation choice changes.
6. Commit after every working vertical slice.
