# 07 — Bioinformatics pipeline specification

## Important input distinction

- **POD5:** raw nanopore signal records. A basecaller such as Dorado interprets signal and produces basecalled sequence.
- **FASTQ:** basecalled nucleotide sequence plus per-base quality characters.
- **BAM:** basecalled reads plus alignment/metadata depending on workflow.
- **FASTA:** nucleotide sequence without quality scores, commonly references or assembled contigs.

The MVP begins with FASTQ. POD5 and real MinKNOW integration are later phases. MinKNOW output specifications describe POD5 raw output and FASTQ/BAM basecalled outputs written during acquisition in batches: https://nanoporetech.github.io/ont-output-specifications/latest/minknow/support/.

Dorado basecalling overview: https://software-docs.nanoporetech.com/dorado/latest/basecaller/basecall_overview/.

## Pipeline stages

### Stage 0 — Source validation and manifest

- Check file exists and is inside configured data root.
- Check extension/format and compression support.
- Compute SHA-256 checksum.
- Record file size, source type, creation/import timestamp, sample/run association, and declared sequencing platform/chemistry if known.
- Mark source as `file_import`, `simulated_replay`, or `instrument_feed`.
- Do not infer platform from file extension alone.

### Stage 1 — FASTQ parser and batcher

- Parse records incrementally; do not read the entire file into memory.
- Validate `@` header, sequence line, `+` separator, quality line, and sequence/quality length parity.
- Preserve read ID and record order.
- Batch by configurable read count and optionally byte ceiling.
- Create immutable batch manifest containing batch ID, ordinal, read count, first/last read index, source byte range where practical, checksum, and parser version.
- Record malformed and duplicate reads with explicit reason codes.
- Replay delay can be `as_fast_as_possible` or a factor relative to simulated time. Clearly label replay.

Do not tail a file that may still be written unless the input adapter has a tested chunk-completion protocol. Prefer complete immutable chunk files or replay from a completed FASTQ.

### Stage 2 — QC

Record as available:
- Total, accepted, rejected reads.
- Read length min/median/mean/max and histogram bins.
- Mean/median read quality and quality histogram where valid.
- Ambiguous base count/rate.
- Adapter/barcode/filter information if supplied by upstream basecaller or QC tool.
- Filter configuration and tool version.

QC is not merely deletion. Preserve pre-filter counts and rejection reasons. Do not use arbitrary universal quality cutoffs; make the profile explicit and test sensitivity.

### Stage 3 — Taxonomic classification

Candidate tool path: Kraken2, optionally followed by Bracken for compatible abundance estimation.

Kraken2 can read sequence data from standard input using `/dev/fd/0`, which can support bounded-batch operation: https://kraken2.readthedocs.io/en/latest/classification.html.

Caveats:
- Validate the chosen Kraken database against the organisms and ONT read profile.
- Kraken2 classification is k-mer/database dependent; report unclassified/ambiguous reads and database version.
- Do not claim a species-level assignment when evidence only supports a higher taxonomic rank.
- Bracken requires a compatible Kraken database and read-length-specific k-mer distribution files. Its assumptions and read-length profile need evaluation for ONT long reads before it is used as the primary abundance estimator: https://ccb.jhu.edu/software/bracken/index.shtml?t=manual.
- Compare results against known mock-community composition and an independent reference where possible.

### Stage 4 — AMR-associated sequence evidence

Use an explicit evidence ladder:

1. **Candidate read alignment:** align quality-controlled reads against a curated nucleotide AMR reference catalog using a validated long-read alignment strategy (for example, minimap2 with a documented preset and filters).
2. **Gene-level aggregation:** aggregate independent read support, identity, aligned coverage, breadth, mapping quality, orientation, and ambiguity among similar alleles.
3. **Context/host attribution:** only claim host linkage when read, contig, assembly, or other linkage evidence connects the determinant to an organism.
4. **Confirmatory analysis:** run appropriate tools on suitable inputs (e.g., assembled contigs/genomes) and compare calls.
5. **Phenotype caveat:** genotype-based markers do not guarantee expression or phenotypic susceptibility.

Tool suitability notes:
- CARD RGI has a documented metagenomic read BWT mode using short DNA reads and aligners including Bowtie2/BWA/KMA. Do not automatically assume this validates Nanopore long-read processing; test the exact tool mode and read chemistry first: https://github.com/arpcard/rgi/blob/master/docs/rgi_bwt.rst.
- NCBI AMRFinderPlus is valuable for curated resistance gene and mutation identification on supported nucleotide inputs. In this architecture, use it as a confirmation/reference workflow on suitable assembled contigs or genomes unless a separately validated read mode is established: https://www.ncbi.nlm.nih.gov/pathogens/antimicrobial-resistance/AMRFinder/.
- CARD database releases and AMRFinder database releases must be recorded with each execution.

### Stage 5 — Variant observation

This is not a full strain reconstruction engine. For validated mapping/variant calls, record:
- Reference accession and version.
- Position and alleles.
- Depth/coverage.
- Alternate allele count and frequency.
- Base quality and mapping quality summaries.
- Read IDs and strand support.
- Filters and callability status.

Potential allele-frequency patterns are hypotheses for mixture, not proof. Sequencing errors, reference bias, mapping ambiguity, recombination, and uneven coverage can produce misleading signals.

### Stage 6 — Strain reconstruction (later phase)

Strainy is a relevant long-read metagenomic strain haplotyping tool, but it takes a de novo metagenomic assembly as input and identifies/phases strain variants. Treat it as an offline or periodic refinement stage, not a per-read real-time worker: https://www.nature.com/articles/s41592-024-02424-1.

The ZymoBIOMICS dataset PRJNA804004 is explicitly listed as a Strainy Nanopore mock-community dataset. Use it for controlled validation after checking the actual SRA run metadata and platform for each selected run.

### Stage 7 — Aggregation and evidence policy

Maintain cumulative per-run and per-sample observations. Every update references the source batch and pipeline execution. Use deterministic aggregation and versioned evidence rules.

Do not hardcode an uncalibrated confidence percentage. Evidence state transitions must be justified by validation data and a configuration record.

## Tool adapter contract

Each adapter exposes:
- `tool_name`, `tool_version`, `reference_name`, `reference_version`, `reference_checksum`.
- Input artifact IDs and checksums.
- Validated parameters.
- `started_at`, `finished_at`, exit code, elapsed time, stdout/stderr artifact paths.
- Structured results conforming to a versioned schema.
- Status: `queued`, `running`, `completed`, `partial`, `failed`, `cancelled`.

## MVP pipeline profile

1. FASTQ validation and chunking.
2. QC summary.
3. Kraken2 batch classification only after small ONT test/benchmark and database setup; otherwise provide a clearly labelled unavailable/fixture adapter.
4. AMR candidate matching against a small controlled reference catalog only after validation; use no fabricated biological results.
5. Cumulative evidence and events.

Advanced abundance estimation, RGI/AMRFinder confirmatory tools, assembly, strain phasing, and POD5 basecalling are staged enhancements.
