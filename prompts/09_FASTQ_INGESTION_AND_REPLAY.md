# Prompt 09 — FASTQ ingestion, batching, and deterministic replay

## Goal
Build a safe, memory-bounded FASTQ parser and simulated replay service.

## Scope
- Parse FASTQ incrementally from disk; support gzip only if implemented and tested.
- Validate record structure and sequence/quality length equality.
- Preserve read IDs and order.
- Detect malformed and duplicate records with explicit reason codes.
- Produce immutable batches with deterministic IDs/checksums, read counts, ordinal, read index range, and source artifact.
- Publish batch-ready messages to Redis Streams.
- Support batch size and replay speed configuration.
- Mark every replayed run as `simulated_replay`.

## Reliability requirements
- Idempotent batch publishing.
- At-least-once queue delivery handled with idempotent stage persistence.
- Worker acknowledges only after durable output.
- Recover pending messages after worker crash.
- Bounded memory and clear cancellation semantics.

## Constraints
Do not tail arbitrary partially written files. Do not parse POD5 in this phase. Do not label replay as live device integration.

## Verification
Use small valid, malformed, empty, gzip (if supported), and duplicate-ID fixtures. Test deterministic batch checksums, ordering, cancellation, replay rate, worker restart, retry, and no duplicate cumulative counts. Run tests.
