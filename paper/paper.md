---
title: "StreamGuard: Reproducible, Evidence-Disciplined Incremental Analysis for Long-Read Nanopore Metagenomics"
tags:
  - Python
  - TypeScript
  - bioinformatics
  - nanopore
  - metagenomics
  - antimicrobial resistance
authors:
  - name: Mayank Sharma
    affiliation: 1
affiliations:
  - name: Independent Researcher
    index: 1
date: 09 December 2026
bibliography: paper.bib
---

# Summary

Long-read Oxford Nanopore sequencing produces reads incrementally over several hours, yet standard metagenomic and antimicrobial resistance (AMR) workflows typically delay interpretation until sequencing completes. In mixed microbial populations (such as wastewater or mock communities), early read batches are noisy and host-gene context is frequently ambiguous. **StreamGuard** is a local-first, reproducible streaming bioinformatics platform that models incremental batch-by-batch evidence accumulation under explicit, versioned policies rather than opaque confidence scores.

# Statement of Need

Ad-hoc streaming scripts rarely preserve the provenance, checksums, and parameter hashes needed for reproducible genomic surveillance, and single-badge alert systems often conflate preliminary read matches with confirmed biological interpretation. StreamGuard addresses this gap by combining:

1. **Deterministic Bounded-Memory Replay:** A streaming FASTQ/gzip parser that chunks reads into immutable, SHA-256-checksummed batches over Redis Streams (`simulated_replay` or `file_import`) without storing raw read sequences in relational rows.
2. **Idempotent Bioinformatics Workers:** Consumer-group workers for quality control (`QcSummary`), taxonomic screening (`Kraken2`), and long-read AMR candidate alignment (`minimap2 -x map-ont`), with explicit `tool_unavailable` and `not_configured` reporting when external binaries or databases are absent.
3. **Confirmatory & Assembly Boundaries:** Adapter contracts that restrict `CARD RGI` and `NCBI AMRFinderPlus` to assembled contigs or genomes, and treat `Strainy` as an offline/periodic refinement stage requiring a *de novo* metagenomic assembly (`metaFlye`).
4. **Evidence-Disciplined Alert Policy:** A versioned `EvidencePolicy` (`observed` → `candidate` → `supported` → `validated`) that tracks missing and contradictory evidence and keeps **operational severity** and **reviewer acknowledgement** strictly separate from scientific evidence state.

# Architecture

StreamGuard separates storage, streaming execution, and visualization across a FastAPI backend (`apps/api`), PostgreSQL 16 + Alembic persistence, Redis 7 Streams, Server-Sent Events (SSE), and a React 19 + TypeScript console (`apps/web`) with runtime Zod validation and an isolated `Demo Mode` toggle.

# Benchmark Results

We evaluated StreamGuard's incremental replay, QC, and taxonomic classification pipeline on the first `10,000` Oxford Nanopore GridION reads from NCBI BioProject `PRJNA804004` (`SRR17913199`, `86 MB` FASTQ, `20` batches of `500` reads) using `Kraken 2.17.2` against the `k2_standard_08_GB_20261022` index (`7.5 GB` `hash.k2d`):

- **Ingestion & QC:** Deterministic replay across `20` batches completed in `555.8 ms` total (`27.8 ms/batch`); `compute_batch_qc` (`qc-default-v1`) accepted `10,000/10,000` reads with `95.48 ms/batch` mean latency (`392.8 MB` Python worker peak RSS).
- **Kraken2 Full-File vs. Incremental Batches:** Full-file classification completed in `16,209 ms` (`9,864` classified, `136` unclassified, `7,658.3 MB` child peak RSS due to per-invocation database loading).

| Checkpoint | Batches | Reads | Classified | Mean Kraken2 Batch Latency | Top-8 Genus Concordance vs. Full File |
|---|---:|---:|---:|---:|---:|
| Early | 4 | 2,000 | 1,975 | 5,549.0 ms | 0.625 (5/8) |
| Mid | 10 | 5,000 | 4,932 | 5,633.2 ms | 0.750 (6/8) |
| Complete | 20 | 10,000 | 9,864 | 5,230.9 ms | 1.000 (8/8) |

Note: Each per-batch subprocess invocation reloads the `7.5 GB` Kraken2 index; keeping a persistent `--memory-mapping` / daemonized classifier is a straightforward optimization for sub-second batch latency. AMR alignment (`minimap2 2.31-r1302`) was verified at the tool-availability level and awaits a curated CARD FASTA benchmark.

# Scientific Limitations

StreamGuard is a research prototype, not a clinical diagnostic tool. Detection of an AMR-associated sequence does not establish expressed phenotypic resistance, sample-level co-occurrence does not prove host-gene linkage (`host_linkage_status = "unlinked"` by default), and multi-batch alerts do not constitute outbreak confirmation.

# Acknowledgements

StreamGuard builds on open-source scientific ecosystems including FastAPI, SQLAlchemy, React, TanStack Query, `minimap2` [@Li2018], `Kraken2` [@Wood2019], `CARD` [@Alcock2023], `AMRFinderPlus` [@Feldgarden2021], and `Strainy` [@Kazantseva2024].

# References
