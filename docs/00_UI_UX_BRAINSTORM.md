# 00 — UI/UX brainstorm and product experience direction

## Product experience goal

StreamGuard should feel like a scientific instrument console: measured, trustworthy, efficient, and transparent. The primary user is a researcher following a sequencing run and evaluating biological evidence, not a casual consumer browsing a dashboard.

## Direction selected

**Precision research console** with a light neutral theme by default and a carefully tuned dark theme for extended monitoring. Use a compact left navigation rail, a restrained top bar, clear page titles, operational status strips, and large analysis areas. Use accent color for actions and evidence states, not decoration.

## Directions considered

### 1. Generic SaaS analytics dashboard — rejected

Why: oversized KPI cards, decorative gradients and generic charts do not help users reason about scientific evidence. They also encourage false precision when results are still partial.

### 2. Neon cyber / command-center aesthetic — rejected

Why: glowing borders and highly saturated colors reduce legibility and imply urgency. Scientific uncertainty should be communicated calmly and explicitly.

### 3. Dense desktop bioinformatics workstation — adapted

Why: data tables, provenance, filters and sample-level detail suit the domain. However, a fully dense legacy interface can overwhelm new researchers. Use progressive disclosure: concise overview first, detailed evidence on selection.

### 4. Precision research console — selected

Combines calm visual design, operational monitoring, scientific tables, transparent evidence drawers, and responsive navigation.

## Core information architecture

```text
StreamGuard
├── Overview
├── Live Runs
│   ├── Run list
│   └── Run monitor
├── Samples
│   └── Sample explorer
│       ├── Summary
│       ├── Taxonomy
│       ├── AMR findings
│       ├── Variants / strains
│       └── Provenance
├── AMR Analysis
├── Strain Analysis
├── Alerts & Evidence
├── Experiments & Benchmarks
├── References & Tools
└── Settings
```

## Main user journeys

### Journey A — Start an incremental replay

Overview → New run → Select sample → Select FASTQ artifact → Choose profile/batch size/replay factor → Review source mode → Start replay → Run monitor.

At every point, the source mode is visible. A file replay is always labelled `SIMULATED REPLAY`; it never uses live-device language.

### Journey B — Investigate an AMR candidate

Alert center → Open candidate → Read plain-language summary → Inspect reference and alignment evidence → Review read IDs/coverage/identity/ambiguity → Inspect host-linkage state → Review evidence policy and tool/database version → Acknowledge for follow-up.

The acknowledgement action never upgrades scientific evidence state.

### Journey C — Evaluate a research experiment

Experiments → Open experiment → Review dataset manifest → Review baseline and incremental configuration → Compare read checkpoints → Inspect precision/recall/false-alert metrics when labels exist → Export run manifest and figures.

## Screen hierarchy

### Overview

Primary question: “What is happening now?”
- Active runs and their source modes.
- Worker and queue health.
- Read throughput and processing latency.
- Recent evidence/alert activity.
- A clear no-data onboarding state.

### Run monitor

Primary question: “Is this run progressing, and where is the pipeline?”
- Run status and source-mode banner.
- Cumulative read count and reads/bases over time.
- Batch table with status, retries, checksum and stage latency.
- Pipeline stage timeline.
- QC metrics and run provenance.

### Sample explorer

Primary question: “What evidence has accumulated for this sample?”
- Summary and sample metadata.
- Taxonomic assignments with rank and ambiguity.
- AMR findings with read/contig/genome evidence type.
- Variants and strain estimates only when the method supports them.
- Provenance and analysis history.

### Evidence center

Primary question: “Why did the software create this finding, and what is still missing?”
- Observed data.
- Candidate inference.
- Supporting/contradictory evidence.
- Threshold/configuration and versions.
- Evidence-state history.
- Explicit interpretation limitations.

### Research workbench

Primary question: “Did the proposed method improve on the baseline?”
- Experiment setup.
- Dataset and run manifests.
- Baseline comparison.
- Detection-time curves.
- False-alert and accuracy metrics.
- Reproducibility export.

## Interaction principles

- Progressive disclosure: show high-level status first, then detailed evidence on demand.
- Never hide the data source, analysis checkpoint, reference release, or last-updated time.
- Keep filters and table state when opening/closing detail views.
- Use non-blocking toasts for normal completion and inline errors for failures that need action.
- Confirm destructive actions.
- Avoid updating charts on every read; aggregate updates to readable intervals.
- A stale/disconnected signal must be clear and must not look like a healthy idle state.
- Empty states teach the next step without fabricating sample results.

## Visual and component principles

- Neutral canvas, surface panels, subtle borders, restrained teal/blue accents.
- Amber means review/candidate; red means operational failure or explicitly defined high severity; green means completed/healthy. Text labels always accompany color.
- Use tabular numerals for metrics and monospace for accession/read/run identifiers.
- Use ECharts selectively for time-series, heatmaps and variant-frequency displays; provide a table/download alternative.
- Use TanStack Table for sortable/filterable scientific grids.
- Use shared status/evidence badges and consistent terminology across pages.
- Keep density consistent; do not turn every value into an individual card.

## Non-negotiable trust affordances

1. Persistent `DEMO DATA` or `SIMULATED REPLAY` label when applicable.
2. Last-updated timestamp and connection status on live views.
3. Evidence details one click away from each finding.
4. Visible database/software version and method provenance.
5. Explicit “not assessed”, “not configured”, and “insufficient evidence” states.
6. No outbreak-confirmed state in MVP.
7. No phenotypic resistance claim from gene presence alone.
8. No host attribution from same-sample co-occurrence alone.

## Design review checklist

- Does a first-time user know what a run is and how to start one?
- Can a researcher tell real file import, replay, demo, and device modes apart?
- Can a reviewer understand why an alert exists within two interactions?
- Does the interface clearly distinguish a missing result from a negative result?
- Are charts interpretable without relying on color alone?
- Can all major flows be completed using a keyboard?
- Does the mobile layout remain usable without pretending it is a full workstation?
