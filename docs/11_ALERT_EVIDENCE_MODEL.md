# 11 — Alert and evidence model

## Purpose

The alert system communicates the strength and limitations of evidence. It must not exaggerate what sequence data supports.

## Separate four concepts

1. **Observation:** a measured result from a tool or input.
2. **Evidence state:** how far the result has passed the defined evidence/validation process.
3. **Operational severity:** how important it is for a researcher to review.
4. **Acknowledgement:** whether a user has reviewed the item.

These are separate fields and must never be collapsed into one colored badge.

## Evidence states

| State | Meaning | Example |
|---|---|---|
| `observed` | A raw tool result or signal was recorded; no quality decision implied | A read alignment was emitted |
| `candidate` | Preliminary filters support follow-up; may be incomplete or ambiguous | A resistance-associated sequence matched a reference above a screening threshold |
| `supported` | Multiple independent evidence checks support the finding under a documented rule | Adequate read support, identity/coverage, and consistency across checkpoints |
| `validated` | Passed a predefined research validation protocol against appropriate labelled/controlled data | The method passed a specified test protocol and run manifest |

`validated` is a research protocol status, not clinical validation or official outbreak confirmation.

## Evidence dimensions for AMR marker candidates

- Reference gene/accession and database release.
- Sequence identity and aligned coverage/breadth.
- Alignment length and mapping quality.
- Number of independent supporting reads and read IDs.
- Read quality and relevant QC filters.
- Ambiguity among homologous genes/alleles.
- Evidence level: raw read, contig, assembled genome, or isolate.
- Host linkage method and evidence, if any.
- Whether the result is consistent across successive batches.
- Contradictory or missing evidence.
- Software/tool and configuration versions.

Do not compute a simplistic weighted confidence score unless the score is calibrated against labelled data and calibration metrics are reported. A score without calibration must be labelled as an internal heuristic and not called a probability.

## Evidence dimensions for taxonomy

- Classifier and database versions.
- Classification rank.
- Classified/unclassified/ambiguous read counts.
- Per-read or aggregated support.
- Reference coverage and confidence metrics available from the selected method.
- Contamination/host/background handling, if performed.
- Validation against a known mock community or ground truth.

## Evidence dimensions for strain/variant findings

- Reference/assembly ID and version.
- Variant position and allele.
- Depth and base/mapping quality.
- Alternate allele support, strand/read distribution.
- Read linkage/phase information.
- Variant co-occurrence across the same long reads or contigs.
- Evidence of separate haplotypes/populations.
- Estimate uncertainty and known tool limitations.

A minor allele-frequency signal can reflect a real second strain, sequencing error, mapping artifact, contamination, or another biological process. Do not automatically call it a second strain.

## Alert types

- `amr_marker`: AMR-associated sequence evidence.
- `taxon_signal`: taxonomic observation requiring review.
- `strain_signal`: evidence for multiple strains or emerging variant pattern.
- `cross_sample_signal`: similar findings across multiple samples with relevant metadata.

## Outbreak boundary

The application may show “cross-sample signal requiring epidemiological review.” It must not state “outbreak confirmed” unless a separate expert-approved epidemiological protocol and appropriate evidence are implemented. A single sample or a shared AMR gene is insufficient.

## Alert lifecycle

Operational status: `open`, `acknowledged`, `resolved`, `dismissed`.

Evidence state remains independently recorded and may change as new batches arrive. Acknowledging an alert does not validate it.

## User-facing evidence detail layout

1. Summary in plain language.
2. What was directly observed.
3. What the system infers and does not infer.
4. Supporting reads/alignments and reference.
5. Quality/coverage/identity details.
6. Sample/organism context and host-linkage status.
7. Threshold and policy version.
8. Missing/contradictory evidence.
9. History of state changes and new supporting batches.
