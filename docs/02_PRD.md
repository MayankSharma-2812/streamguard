# 02 — Product requirements document

## Release target

**MVP 0.1:** local-first research prototype using FASTQ input and deterministic incremental replay. Real instrument streaming and POD5 basecalling are later integrations.

## Primary workflow

1. Researcher creates a sample and sequencing run.
2. Researcher selects an existing local FASTQ file or a small approved fixture.
3. Researcher configures replay batch size and replay speed.
4. Ingestion parser validates FASTQ records and creates immutable batch manifests.
5. Batches enter Redis Streams and are consumed by independent workers.
6. QC executes first; taxonomy and AMR evidence stages follow.
7. Aggregation updates cumulative sample/run state.
8. Evidence policy evaluates candidate/support states using a versioned configuration.
9. API emits run events through SSE.
10. UI updates charts, tables, status, and evidence drawers.
11. Researcher stops or completes the run and exports a reproducibility manifest.

## Functional requirements

### FR-01 — Project and sample metadata
- Create, view, edit, and archive research projects and samples.
- Sample metadata must include a stable sample ID, collection date/time when known, source type, location label (optional/coarsened), and free-text notes.
- Do not require personally identifying patient data in the MVP.

### FR-02 — Run creation
- Create a run associated with exactly one sample and one input source.
- Record input format, file name, byte size, SHA-256 checksum, file metadata, basecalling metadata if supplied, and whether the source is real, replayed, or synthetic.
- Run status: `created`, `queued`, `running`, `paused`, `completed`, `failed`, `cancelled`.

### FR-03 — FASTQ ingestion/replay
- Stream records from FASTQ without loading the full file into memory.
- Support plain FASTQ and gzip FASTQ if implemented; report unsupported compression clearly.
- Create configurable batches by read count or bounded byte size.
- Validate record structure, unique read identifiers within the run, sequence/quality length equality, and malformed records.
- Record duplicate/invalid counts; do not silently discard malformed data.
- Provide replay speed control and an explicit simulated-time indicator.
- Never label file replay as live instrument data.

### FR-04 — QC
- Compute read count, length distribution summary, mean/median length, quality summary, N-count/ambiguous-base rate, and accepted/rejected counts when the underlying tool supports those metrics.
- Keep filters configurable and versioned.
- Preserve pre-filter and post-filter counts.

### FR-05 — Taxonomy
- Provide a taxonomy adapter interface.
- First implementation may call Kraken2 on bounded batches or a sample-level batch, provided the run manifest documents its configuration and the suitability for ONT reads is benchmarked.
- Store per-batch classification output and cumulative summaries.
- Do not treat a taxonomy assignment as definitive species identification where the classifier reports ambiguity or low evidence.
- Bracken may be added for compatible abundance estimation, but its read-length-specific database requirements and suitability for ONT long-read profiles must be explicitly validated.

### FR-06 — AMR evidence
- Provide an AMR adapter interface.
- Support initial candidate alignment to a versioned curated AMR reference catalog using a validated long-read alignment strategy.
- Store gene identity, aligned coverage, alignment length, read support, reference accession, database release, tool version, and ambiguity/quality caveats.
- Add RGI/AMRFinderPlus as confirmatory analyses on supported input types (for example, assembled contigs or genomes). Do not assume every tool supports raw ONT read-stream classification.
- Display AMR marker detection as genotype-associated evidence, not phenotypic susceptibility.

### FR-07 — Mixed-population/strain analysis
- MVP: record variant observations and allele-frequency summaries only when produced by a validated pipeline.
- Later: run assembly and strain phasing as a separate refinement stage.
- Record minimum coverage, mapping quality, base quality, strand/read support, and uncertainty.
- Do not report a precise strain proportion if the data do not support it.

### FR-08 — Evidence policy and alerts
- Evidence states: `observed`, `candidate`, `supported`, `validated`.
- Alert categories: `amr_marker`, `taxon_signal`, `strain_signal`, `cross_sample_signal`.
- Evidence state and alert lifecycle status must be separate fields.
- Alerts must include rationale, supporting evidence references, thresholds/config version, caveats, timestamps, and affected sample/run IDs.
- Acknowledgement is a user workflow action; it does not change scientific validity.
- No automatic outbreak declaration.

### FR-09 — Live updates
- SSE endpoint streams run lifecycle, batch progress, stage completion, cumulative summary updates, and alert changes.
- Event IDs must be monotonic or otherwise replayable; reconnect logic must be documented.
- The frontend must handle duplicate events, reconnect, stale state, and API refetch.

### FR-10 — Experiments and benchmarking
- Create experiment records describing dataset, run selection, baseline, replay parameters, tool/database versions, and evaluation labels.
- Compare incremental outputs at configured read fractions/batch checkpoints with final-run/batch baseline outputs.
- Report time-to-candidate and time-to-supported finding separately.
- Report precision, recall, F1, false-alert rate, throughput, latency, abundance error, and uncertainty where ground truth permits.

### FR-11 — Provenance/export
- Export JSON manifest and CSV/TSV summaries.
- Capture file checksum, sample/run IDs, pipeline version, tool versions, database release/checksum, parameters, container image digest, timestamps, code commit, and replay settings.
- Export must clearly identify missing provenance fields.

## Non-functional requirements

- Local-first operation; no external upload by default.
- Worker failures do not corrupt run state or cause double counting.
- Large read files are processed incrementally and not loaded entirely into RAM.
- No per-read sequence content in the relational database by default.
- Responsive UI at desktop, tablet, and mobile widths; desktop is the primary analysis environment.
- Target WCAG 2.2 AA practices for core workflows.
- Logs are structured and include run ID, batch ID, stage, and execution ID.
- Long-running scientific commands have timeouts, cancellation handling, bounded concurrency, and captured stdout/stderr paths.

## Acceptance criteria for MVP

1. Start a replay from a valid fixture and see batches arrive with stable IDs.
2. Restart a worker mid-run and verify unacknowledged work is retried without duplicate cumulative counts.
3. Feed malformed FASTQ and verify a clear validation report and controlled failure behavior.
4. Run the same fixture twice with the same configuration and compare deterministic outputs.
5. Disconnect the browser from SSE and verify it reconnects and refreshes authoritative run state.
6. Open an AMR candidate and inspect its reference, alignments/read IDs, thresholds, and caveats.
7. Ensure the interface cannot present simulated replay as a live sequencing device.
8. Ensure no finding claims phenotypic resistance or outbreak confirmation without separate evidence and validation.
