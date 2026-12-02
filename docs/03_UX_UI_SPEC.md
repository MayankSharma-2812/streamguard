# 03 — UX/UI specification

## Experience direction

Build an **instrument-grade genomic research console**: precise, calm, data-dense where needed, and readable for long analysis sessions. It should feel like professional scientific software, not a template SaaS dashboard.

### Visual principles

- Light theme by default: warm/cool neutral canvas, white/near-white surfaces, dark ink, restrained teal/blue accents.
- Dark theme: graphite surfaces with muted borders and the same semantic accent system.
- Use color to communicate state, never as the only signal. Pair color with text and/or icon.
- Avoid neon gradients, glowing borders, glassmorphism as a default, decorative blobs, 3D charts, oversized headings, excessive cards, and meaningless motion.
- Use clear hierarchy: page title, concise context, primary action, then analysis content.
- Keep chart decoration minimal; prioritize axis labels, units, legends, time ranges, threshold context, and interpretation notes.

## Application navigation

Primary sidebar sections:

1. Overview
2. Live Runs
3. Samples
4. AMR Analysis
5. Strain Analysis
6. Alerts & Evidence
7. Experiments
8. Reference Databases / Tools
9. Settings

Top bar:
- Current workspace/project selector.
- Global search (future-ready; do not build fake search functionality).
- Data mode indicator: `LIVE DEVICE`, `FILE IMPORT`, `SIMULATED REPLAY`, or `DEMO DATA`.
- Worker/API connection state.
- Theme toggle.
- User/workspace menu may be omitted for single-user MVP.

## Required screens

### 1. Overview / Command Center

Purpose: answer “What is happening in this research workspace?”

Sections:
- Active runs list with run status, sample ID, source mode, elapsed time, processed reads, and pipeline health.
- Compact operational metrics: runs active, reads processed, queue backlog, workers healthy, open evidence alerts. Only show values backed by the API.
- Throughput/time-series chart with explicit units and selected time range.
- Pipeline stage health panel.
- Recent activity/event feed.
- Alert preview with state labels and severity separate from scientific validity.

Avoid generic KPI cards for metrics with no operational value. Prefer small metric strips and compact tables.

### 2. Live Run Monitor

Purpose: follow a single run while data arrives.

Header: run ID, sample ID, source format, source mode badge, status, elapsed time, stop/pause actions when supported.

Main layout:
- Left/primary: reads per minute and cumulative processed-read chart; batch timeline.
- Secondary: accepted/rejected/QC counts, queued/processing/completed batches, current stage and worker state.
- Pipeline stage timeline: ingest → QC → taxonomy → AMR evidence → aggregation → alert evaluation.
- Recent batch table: batch ID, first/last read index, read count, checksum, status, processing latency, retries.
- Run manifest/provenance tab.

For `SIMULATED REPLAY`, show replay rate and simulated clock. Do not show a connected-device icon.

### 3. Sample Explorer

Purpose: inspect one sample and its accumulated evidence.

Tabs:
- Summary: metadata, data source, total reads, latest analysis checkpoint.
- Taxonomy: ranked taxa table, relative/absolute counts where available, classification confidence/evidence, database version.
- AMR: candidate genes, drug classes, reference identity/coverage, supporting reads, host-linkage status.
- Variants: positions, reference/alternate allele, depth, allele frequency, strand/read support, filters.
- Provenance: input checksum, pipeline executions, tools and reference releases.

### 4. AMR Analysis

Table columns:
- Gene/marker name and accession.
- Resistance mechanism/class.
- Evidence state.
- Identity and aligned coverage.
- Supporting independent reads.
- Sequence context (read-level, contig-level, or isolate-level).
- Potential host attribution with an explicit evidence label.
- Database/tool version.
- Last updated checkpoint.

Use a side drawer or detail page for evidence. Do not truncate scientific context to fit a tiny card.

### 5. Strain Analysis

MVP state may be “not configured / not yet available” until a valid variant pipeline exists. Never fill with invented strain proportions.

When implemented, show:
- Candidate strain/cluster identifiers (clearly defined).
- Variant frequency plots and coverage.
- Haplotype/long-read linkage evidence.
- Estimated abundance with uncertainty interval when method supports it.
- Method, software version, assembly graph/reference, and limitations.

### 6. Alerts & Evidence Center

List view filters: evidence state, category, date, sample, run, acknowledgement status.

Alert detail must answer:
- What was observed?
- What is the system inferring (if anything)?
- What evidence supports it?
- What evidence is missing or contradictory?
- Which thresholds/configuration were applied?
- Which reference database and software versions were used?
- What would upgrade/downgrade the evidence state?

Keep scientific `evidence_state` separate from operational `acknowledgement_status`.

### 7. Experiments & Benchmarking

- Experiment metadata and dataset manifest.
- Replay parameters and checkpoints.
- Incremental-vs-final baseline comparison.
- Time-to-candidate and time-to-supported finding plots.
- Precision/recall/F1 and false-alert rate when labelled truth exists.
- Processing latency/throughput plots.
- CSV/JSON export and reproducibility manifest.
- Make unavailable metrics explicit rather than substituting demo numbers.

### 8. Reference Databases / Tools

Show configured tool names, versions, paths/status, reference release, checksum, download location, and validation date. Do not download large databases automatically.

### 9. Settings

- Data root and storage status.
- Worker concurrency and resource limits.
- Replay defaults.
- Pipeline profile and thresholds/config versions.
- Theme and display density.
- Export and logging options.

## UX states to design for every major view

- First-use empty state with a useful next action.
- Loading/skeleton state that preserves layout.
- Partial-data state (“analysis still running”).
- No-result state (“no marker detected in analyzed data” must not imply absence in the full sample).
- Error state with actionable message and correlation/run ID.
- Stale/disconnected state with last-updated timestamp and reconnect action.
- Demo/simulated state with persistent banner.
- Large-data state with pagination/virtualization and export.

## Responsive behavior

- Desktop ≥1280 px: full sidebar + multi-column analysis layout.
- Laptop/tablet 768–1279 px: collapsible sidebar; stack secondary panels.
- Mobile ≤767 px: compact navigation, single-column content, tables become horizontally scrollable or use a key-value detail layout. Mobile is for inspection/acknowledgement, not full scientific configuration.
- Test at 1440, 1024, 768, and 390 px.

## Accessibility

- Target WCAG 2.2 AA for core flows.
- All controls keyboard-operable and visibly focused.
- Text and interactive controls meet contrast guidance.
- Do not rely on color alone for alert status or chart interpretation.
- Form controls have labels and errors associated programmatically.
- Charts expose text summaries and tabular data alternatives.
- Respect reduced-motion settings.
- Use appropriate heading hierarchy, landmarks, and accessible names.

## Interaction details

- Use confirmation for destructive actions (delete sample, cancel run) and explain consequences.
- Stop/pause controls must reflect actual backend capability; do not display inert buttons.
- Every chart supports a clear time range and data provenance.
- Selecting a table row opens a detail view without losing filters/sort where feasible.
- SSE events update only affected query data; periodically reconcile with authoritative API state.
- Do not animate every incoming read. Aggregate display updates at a sensible interval to avoid visual noise.
