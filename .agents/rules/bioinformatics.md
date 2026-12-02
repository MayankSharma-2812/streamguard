# Bioinformatics and data rules

- Read `docs/07_BIOINFORMATICS_PIPELINE.md`, `docs/08_DATA_SOURCES.md`, and `docs/12_REPRODUCIBILITY_BENCHMARKS.md` before adding scientific tool integrations.
- Build adapters with explicit input/output contracts, version capture, timeouts, resource limits, structured logs, and deterministic test fixtures.
- Distinguish read-level evidence from contig/assembly-level evidence and isolate-level phenotype evidence.
- Verify tool suitability for Oxford Nanopore long reads before presenting it as supported. Do not assume a short-read workflow is valid for long-read data.
- Kraken2 output is a classification result, not an independently validated abundance truth. Validate the database and read-length context. Bracken requires compatible database/read-length distribution files and should be benchmarked for the actual ONT read profile.
- CARD RGI's documented BWT read mode describes short DNA reads using supported aligners. Do not claim it directly validates ONT long-read performance without an explicit evaluation.
- AMRFinderPlus is used on suitable nucleotide sequence inputs such as assembled contigs/genomes; do not present it as an unqualified raw-read stream classifier.
- Strainy requires a de novo metagenomic assembly graph/input and is an offline/periodic refinement stage, not the MVP's per-read streaming algorithm.
- Keep failed, partial, ambiguous, and unclassified evidence visible. Never coerce unknown results into a positive finding.
