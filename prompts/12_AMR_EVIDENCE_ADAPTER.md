# Prompt 12 — AMR candidate evidence adapter

## Goal
Implement AMR-associated sequence evidence with explicit distinction between candidate matching and confirmed biological interpretation.

## Scope
- Create a versioned reference catalog interface and small test catalog with provenance/licensing notes.
- Implement a long-read-suitable alignment adapter only after selecting and documenting a validated alignment strategy and parameters.
- Aggregate reference accession, gene, identity, aligned coverage/breadth, alignment length, read IDs, mapping quality, ambiguity, database release/checksum, tool version, and batch checkpoint.
- Save full alignment output as an artifact and concise findings in the database.
- Define confirmatory adapter interfaces for CARD RGI and AMRFinderPlus on supported input types such as suitable contigs/genomes.

## Constraints
- Do not claim RGI short-read BWT mode validates ONT long reads without evaluation.
- Do not run AMRFinderPlus directly on raw FASTQ unless current official documentation confirms that exact input mode.
- Do not infer host identity from same-sample co-occurrence.
- Do not call a marker match phenotypic resistance.
- Do not output a confidence probability unless calibrated.

## Verification
Test homologous gene ambiguity, partial coverage, low identity, multi-read support, duplicate read handling, no reference database, and repeated identical batch input. Run tests and document tool suitability evidence.
