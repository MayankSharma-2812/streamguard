# 01 — Product brief

## Working name

**StreamGuard** — working title; naming can change without changing the research scope.

## One-sentence description

A local-first, reproducible research platform that replays or ingests incremental Nanopore basecalled reads, executes modular metagenomic and AMR analysis stages, accumulates evidence as data arrives, and presents cautious, traceable early-warning signals.

## Problem

Conventional metagenomic workflows commonly analyze a completed or sufficiently accumulated sequencing dataset. This can delay preliminary visibility into microbial composition and resistance-associated markers. Researchers need a way to inspect incoming sequencing data incrementally while preserving scientific traceability, uncertainty, and reproducibility.

## Product goal

Demonstrate a reproducible architecture for incremental analysis and evidence accumulation, then evaluate whether it improves time-to-detection relative to a clearly defined batch baseline without unacceptable loss of precision or recall.

## Primary users

1. **Bioinformatics researcher:** imports a run, inspects QC/taxonomic/AMR results, checks the evidence behind a finding, and reruns analyses with recorded versions.
2. **Microbiology collaborator:** reviews biological interpretation, host-linkage evidence, phenotype caveats, and sample metadata.
3. **Research engineer:** configures workers, tool paths, databases, replay speed, batch size, and reproducibility settings.

The MVP is a single-user local research workspace. Multi-user roles, hosted deployment, clinical operations, and notifications to external authorities are out of scope.

## Core jobs to be done

- Start a run from a FASTQ file or a controlled replay source.
- Observe reads and batches arriving over time.
- Inspect QC summaries and pipeline stage health.
- See taxa and AMR-associated sequence evidence evolve as new batches are analyzed.
- Open a finding and inspect exactly which reads, alignments, references, and thresholds support it.
- Distinguish preliminary findings from findings that passed a documented research validation protocol.
- Reproduce an analysis using the same input checksum, tool versions, reference database versions, and parameters.
- Compare incremental results with a final-run baseline.

## Product principles

1. **Evidence over spectacle:** every claim is traceable to supporting evidence.
2. **Uncertainty is visible:** ambiguous and incomplete results are not hidden.
3. **Incremental by design:** batch arrival and cumulative state are explicit concepts.
4. **Reproducibility by default:** immutable run manifests and versioned parameters.
5. **Biological humility:** gene presence is not phenotypic resistance; co-occurrence is not host linkage; marker detection is not outbreak confirmation.
6. **Local-first:** researchers control data and reference databases locally.
7. **Progressive complexity:** begin with FASTQ replay and core profiling; add raw-signal and advanced strain analysis later.

## Product success criteria

- A user can create a run from a supported FASTQ fixture and observe deterministic incremental batches.
- Each batch is processed idempotently and can be retried without double-counting.
- QC, taxonomy, and AMR candidate outputs are linked to pipeline executions and versioned references.
- UI run state updates without full-page refresh and recovers after temporary SSE disconnects.
- An alert/detail view explains its evidence, limitations, and validation status.
- The same manifest and pinned environment reproduce the same deterministic outputs within defined tolerances.
- The benchmark can measure time-to-first-candidate, time-to-supported finding, precision/recall, false-alert rate, throughput, and latency.

## Explicit non-goals

- Replacing MinKNOW or Dorado.
- Creating a new basecaller.
- Claiming clinical-grade AMR diagnosis.
- Recommending antibiotics or patient treatment.
- Automatically declaring outbreaks.
- Proving host assignment solely from sample-level co-occurrence.
- Building a universal strain deconvolution algorithm in the first release.
- Supporting every sequencing platform and file format in the MVP.
- Processing entire multi-hundred-gigabyte projects on a typical laptop by default.
