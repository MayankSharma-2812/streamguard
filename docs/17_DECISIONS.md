# 17 — Architecture decision records

Keep each decision short and update this file when the implementation diverges from the specifications.

## ADR-001 — Local-first MVP

**Decision:** Build a local single-user prototype first.  
**Reason:** sequencing data can be large/sensitive; local development avoids premature hosting and auth.  
**Consequence:** data-root management, local PostgreSQL/Redis, and local artifact storage are required.

## ADR-002 — FASTQ replay before live instrument integration

**Decision:** Start with completed FASTQ input replayed as deterministic batches.  
**Reason:** enables testable incremental architecture without requiring access to a Nanopore device.  
**Consequence:** replay results must be labelled simulated; cannot claim live instrument validation.

## ADR-003 — React/Vite client

**Decision:** Use React + TypeScript + Vite for the analysis console.  
**Reason:** this is an interactive local research dashboard; server rendering is not a core requirement.  
**Consequence:** API is the source of truth; browser events use SSE.

## ADR-004 — Redis Streams for work coordination

**Decision:** Use Redis Streams consumer groups for batch/stage coordination.  
**Reason:** bounded operational complexity, consumer ownership, pending entries, and acknowledgements.  
**Consequence:** at-least-once delivery must be handled through idempotent persistence.

## ADR-005 — Evidence-first alert semantics

**Decision:** Separate observed/candidate/supported/validated evidence states from operational severity and acknowledgement.  
**Reason:** prevents the UI from exaggerating uncertain biological evidence.  
**Consequence:** evidence provenance and policy versions are first-class entities.

## ADR-006 — Advanced strain assembly is deferred

**Decision:** Treat de novo assembly and Strainy as later, periodic refinement stages.  
**Reason:** Strainy requires assembly input and is not a per-read streaming tool.  
**Consequence:** MVP must not display fabricated strain proportions.

## Pending decisions

- Exact supported taxonomy workflow for ONT read lengths and chosen database.
- Exact long-read AMR reference alignment strategy and filters.
- Whether to adopt Nextflow for batch/confirmatory workflows in the first research release.
- Exact database and artifact retention policy after first functional prototype.

## ADR-007 — Kraken2 adapter availability and Bracken deferral (Prompt 11)

**Decision:** Implement `Kraken2Adapter` behind `TaxonomyAdapter` with explicit `tool_unavailable` / `not_configured` / `timed_out` states, and defer Bracken abundance estimation.  
**Observed limitation:** Neither `kraken2` nor a Kraken2 k-mer database is installed on the host by default; k-mer classification depends heavily on database composition and ONT read length/error profile, and Bracken requires read-length-specific k-mer distribution files evaluated for ONT reads before it can be enabled safely.  
**Consequence:** When `kraken2` or its database is absent, the API and worker report `tool_unavailable` or `not_configured` and never emit fabricated taxonomic classifications.

## ADR-008 — Long-read AMR alignment and confirmatory tool boundaries (Prompt 12)

**Decision:** Use `minimap2 -x map-ont` against a versioned nucleotide AMR catalog for read-level screening (`observed` / `candidate` states only), and restrict `CARD RGI` and `NCBI AMRFinderPlus` confirmatory adapters to assembled `contig` / `genome` inputs.  
**Observed suitability boundaries:**  
- CARD RGI's documented `rgi bwt` read mode targets short DNA reads (`bowtie2`/`bwa`/`kma`) and does not validate ONT long-read performance without an explicit evaluation.  
- NCBI AMRFinderPlus targets assembled nucleotide contigs/genomes rather than raw ONT FASTQ streams.  
- Raw read alignments cannot establish host-gene linkage (`host_linkage_status = "unlinked"`) or expressed phenotypic resistance.  
**Consequence:** Confirmatory adapters explicitly reject raw `fastq` inputs, `Minimap2AmrAdapter` reports `tool_unavailable` / `not_configured` when `minimap2` or the reference catalog is absent, and no uncalibrated probability scores are emitted.


## ADR-009 — Variant observation callability and offline Strainy assembly boundary (Prompt 14)

**Decision:** Separate per-position variant observation (`VariantObservation`, tracking depth, alleles, base/mapping quality, strand support, read IDs, and explicit `callable`/`low_depth`/`uncallable`/`ambiguous_mapping` states) from offline/periodic strain phasing (`MetaFlyeAssemblyBoundary` + `StrainyAdapter`).  
**Observed tool boundaries:**  
- `Strainy` requires a de novo metagenomic assembly (e.g., metaFlye GFA/FASTA) plus long reads for phasing; it is an offline/periodic refinement stage and not a per-read streaming algorithm.  
- A single minor allele-frequency signal can arise from sequencing error, mapping ambiguity, low depth, or reference bias and must never independently infer a second strain or host linkage.  
**Consequence:** `StrainyAdapter` explicitly rejects raw `fastq`/`bam`/`pod5` inputs, uncallable/low-depth positions are preserved with `allele_frequency = None` (when depth is 0) or explicit `LOW_DEPTH`/`LOW_QUAL`/`STRAND_BIAS` filters, and `GET /api/v1/references/tools` reports `flye` and `strainy` availability honestly (`tool_unavailable` when absent).