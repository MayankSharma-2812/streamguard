# 14 — Research protocol: from problem to defensible novelty

## Research question (working)

Can a reproducible incremental analysis architecture identify AMR-associated sequence signals earlier in a Nanopore metagenomic run while maintaining predefined evidence quality and an acceptable false-alert rate?

A second, harder research question is whether mixed-strain variation can be tracked incrementally and refined through periodic long-read assembly/phasing.

These are hypotheses. Their novelty must be checked against the literature before being claimed.

## The WHY / HOW / MECHANISM framework

For each biological or computational problem, answer:

1. **Why does it matter?** Biological/clinical/environmental consequences and research motivation.
2. **How does it happen?** Process and sequence of events.
3. **What mechanism produces it?** Molecular, cellular, population, or computational mechanism.
4. **How many types/classes exist?** Distinguish classifications that answer different questions; do not merge unrelated taxonomies.
5. **How is it detected today?** Existing experimental and computational approaches.
6. **Where does evidence become uncertain?** Coverage, error, reference bias, host linkage, phenotype, metadata, and time.

## YES branch: prior work exists

1. Search review papers and primary research papers.
2. Identify the closest five papers by direct relevance and scientific quality, not view count alone.
3. Include methods papers, biological mechanism papers, benchmark papers, and recent application papers.
4. For each paper, extract problem, WHY, HOW, mechanism, data, labels/ground truth, software/version, metrics, results, limitations, and future work.
5. Reproduce one small published experiment if the data and environment allow.
6. Compare the paper's limits with the exact problem we want to solve.
7. Write a gap statement that names the closest existing method and what it does not establish.

## NO branch: no direct prior work found

“No search result” is not evidence of novelty. Expand into adjacent research areas:
- real-time sequencing and adaptive sampling;
- metagenomic taxonomy and resistome analysis;
- streaming/event-processing systems;
- sequential evidence accumulation and change detection;
- long-read variant phasing and strain reconstruction;
- epidemiological surveillance and cross-sample comparison.

Look for a method from an adjacent field that could be adapted, then test whether the biological assumptions still hold.

## Reverse engineering protocol

For an existing tool or paper:
1. Read its original methods paper and current documentation.
2. Determine input/output formats and assumptions.
3. Identify the biological signal it uses.
4. Inspect its database/reference dependencies.
5. Reproduce a small result with known data.
6. Perturb one condition at a time (read depth, error, mixture ratio, database version, batch size).
7. Record failures and boundary conditions.
8. Formulate a targeted improvement hypothesis.

Reverse engineering means understanding and testing the method, not copying code or claiming the same contribution.

## Correlation protocol

Possible relationships:
- sequencing depth vs detection sensitivity;
- read length vs taxonomic classification;
- candidate evidence vs time/read fraction;
- bacterial abundance vs AMR marker abundance;
- strain mixture proportion vs variant-frequency stability.

For every correlation:
- define unit of analysis and independent samples;
- inspect distributions and outliers;
- account for sequencing depth and compositional effects;
- use an appropriate statistical method;
- report effect size and uncertainty;
- avoid causal language unless the design supports causal inference;
- distinguish association from physical host linkage.

## Novelty assessment template

```text
Proposed idea:
Biological/computational problem:
Closest prior paper/tool:
What it already does:
What remains unresolved:
Why the gap matters:
Our proposed mechanism/method:
What is genuinely different:
Dataset and ground truth:
Experiment that could falsify the idea:
Success metric:
Likely limitations:
```

## Literature matrix template

See `docs/templates/literature-review-matrix.md`.

## Experiment template

See `docs/templates/experiment-record.md`.

## Candidate research contributions

1. A deterministic incremental replay architecture with end-to-end provenance.
2. An evidence accumulation and calibration method for early AMR candidate detection.
3. A comparison of detection latency, false alerts, and final-run agreement across different batch sizes and read depths.
4. Incremental variant-frequency tracking plus periodic strain phasing as a refinement strategy.
5. Host-attribution confidence based on explicit long-read/contig evidence rather than sample co-occurrence.

Select one primary contribution and one secondary contribution. Do not claim novelty until the related work review is complete.
