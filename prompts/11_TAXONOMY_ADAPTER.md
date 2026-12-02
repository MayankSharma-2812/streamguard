# Prompt 11 — Taxonomy adapter

## Goal
Implement a modular taxonomy adapter with transparent configuration and result provenance.

## Scope
- Define a stable adapter interface and output schema.
- Implement a Kraken2 adapter only after confirming binary availability and testing a small ONT FASTQ subset against the configured database.
- Support bounded batch inputs and capture per-read classification artifacts or aggregate reports as appropriate.
- Store classified/unclassified/ambiguous counts and taxonomy rank supported by the evidence.
- Record database checksum/release, Kraken2 version, parameters, elapsed time, and stdout/stderr artifacts.
- Expose tool/database health through the References page.

## Cautions
Kraken2 accepts standard input and can process bounded input, but classifier performance depends on its k-mer database and read characteristics. Do not claim long-read accuracy without benchmark evidence. Bracken is optional and requires compatible read-length distribution data; do not make it the default until ONT read-length suitability has been evaluated.

## Constraints
If Kraken2 or a database is unavailable, report `not_configured` or `tool_unavailable`; do not generate fake classifications. Do not download a full database automatically.

## Verification
Use a tiny approved test fixture and known mock-community subset. Test unclassified records, low evidence, database missing, command timeout, and deterministic report persistence. Record any observed limitation in docs.
