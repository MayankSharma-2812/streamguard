# Prompt 10 — QC worker and summary contract

## Goal
Implement the first scientific worker: FASTQ quality and integrity summaries.

## Scope
- Consume batch-ready stream messages using a Redis consumer group.
- Process only batches not already completed for the same idempotency key.
- Compute supported read count, read length distribution, mean/median, quality summaries, ambiguous-base rate, and accepted/rejected counts according to a versioned profile.
- Store QC summary and full execution provenance.
- Emit `stage.completed` or `stage.failed` event.

## Constraints
- Do not invent unavailable fields.
- Preserve pre-filter and post-filter counts.
- Do not apply arbitrary hidden quality cutoffs.
- Do not store every sequence in PostgreSQL.
- Acknowledge only after output and execution record are durable.

## Verification
Test malformed data, quality length mismatch, low-quality/ambiguous cases, empty batches, worker retry, and idempotent rerun. Compare deterministic summary output across two executions. Run worker and integration tests.
