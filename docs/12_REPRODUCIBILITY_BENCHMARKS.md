# 12 — Reproducibility and benchmark plan

## Reproducibility objective

A researcher should be able to recreate a result from an immutable record of the input data, code, software environment, reference databases, parameters, and processing order.

## Required run manifest

- Project/sample/run IDs.
- Dataset title, accession, source URL, selection criteria, download date, and license/terms note.
- Input artifact name, size, format, and SHA-256.
- Source mode (`file_import`, `simulated_replay`, `instrument_feed`).
- Platform, chemistry, flow cell, basecaller model, and basecalling settings if known.
- Pipeline profile and code commit.
- Tool names/versions and executable/container image digests.
- Reference database names/releases/checksums and download source.
- Every stage's validated parameters.
- Batch size, replay speed, and read range.
- Start/end timestamps and hardware summary where relevant.
- Warnings, exclusions, missing metadata, and failed stages.

## Baselines

Compare:

1. **Batch baseline:** analyze the completed dataset using a documented, version-pinned workflow.
2. **Incremental replay:** analyze the same underlying read order in configured batches.
3. Optional sensitivity runs: different batch sizes and replay speeds.

Ensure both methods use comparable tool/database versions and parameters where possible. If the incremental method uses approximations, record them as a separate method rather than claiming exact equivalence.

## Checkpoints

Use read-count checkpoints such as 5%, 10%, 25%, 50%, 75%, and 100% only as experiment settings, not as universal biological milestones. Also record wall-clock time and number of processed bases. For real instrument data, retain actual instrument timestamps where available.

## Metrics

| Metric | Definition/notes |
|---|---|
| Time to first candidate | Wall-clock/instrument elapsed time from run start to initial candidate |
| Time to supported finding | Time until a finding meets the supported evidence rule |
| Precision | TP / (TP + FP), only where ground truth labels exist |
| Recall | TP / (TP + FN), only where ground truth labels exist |
| F1 | Harmonic mean of precision and recall |
| False-alert rate | Define denominator clearly (e.g. false alerts per sample/run/time period) |
| Throughput | Reads or bases processed per second |
| Processing latency | Batch-ready timestamp to durable result timestamp; report p50/p95 |
| Queue delay | Time waiting before a worker starts |
| Abundance error | Compare estimated abundance to known mock composition; choose appropriate error measure |
| Strain proportion error | Compare estimates to known mixture proportions; report uncertainty |
| Alert stability | Frequency and reason for state upgrades/downgrades across checkpoints |
| Reproducibility | Output equality or tolerance across repeated runs with identical manifest |

Do not compare “time to first candidate” with a completed-run baseline as if they were the same kind of result. Compare both candidate timing and final accuracy/stability.

## Controlled and real-world evaluation

### Controlled mock community

Use ZymoBIOMICS where the exact reference composition and selected run metadata are known. Check actual run platform and protocol before selecting reads. Use this dataset for taxonomy/abundance and, where appropriate, strain tool evaluation.

### Real wastewater samples

Use PRJNA1216731 for realistic diversity and AMR analysis. Interpret it carefully because complete ground truth for every organism/gene/host relationship may be unavailable.

### Synthetic mixtures

Create labelled mixtures from suitable public isolate/reference reads to control strain ratios and gene presence. Record exactly how synthetic mixtures were produced and do not present them as natural samples.

## Statistical reporting

- Use confidence intervals or repeated runs where appropriate.
- Avoid leakage between train/test samples, locations, or time points.
- Report class imbalance and per-class precision/recall.
- Calibrate any confidence score and report reliability/calibration results.
- State when ground truth is incomplete or only partially observable.
- Report the tool/database version used for every comparison.

## Definition of a valid research claim

A claim must specify: dataset, comparison baseline, metric, uncertainty, run configuration, and limitations. “Faster” must state how much faster and under which test conditions. “Accurate” must state which labels, metric, and confidence interval support it.
