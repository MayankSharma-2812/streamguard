# 04 — Design system

## Brand personality

Scientific, precise, dependable, calm, transparent. The application should communicate analytical rigor and explainability rather than urgency or alarmism.

## Color tokens

Use CSS custom properties and semantic names. Exact values may be tuned after a visual implementation pass; preserve contrast and state meaning.

### Light theme direction

| Token | Suggested value | Use |
|---|---|---|
| `--background` | `#F5F7F8` | App canvas |
| `--surface` | `#FFFFFF` | Panels and menus |
| `--surface-muted` | `#EEF2F3` | Subtle grouped areas |
| `--foreground` | `#17252B` | Main text |
| `--muted-foreground` | `#64747B` | Secondary text |
| `--border` | `#DCE4E6` | Dividers and outlines |
| `--primary` | `#176B68` | Primary actions and key links |
| `--primary-foreground` | `#FFFFFF` | Text on primary |
| `--info` | `#2D6F9F` | Informational state |
| `--success` | `#287A58` | Completed/healthy state |
| `--warning` | `#A96918` | Needs review |
| `--danger` | `#B34343` | Failure/high operational severity |

### Dark theme direction

| Token | Suggested value | Use |
|---|---|---|
| `--background` | `#11191D` | App canvas |
| `--surface` | `#182328` | Panels |
| `--surface-muted` | `#202D32` | Grouped areas |
| `--foreground` | `#E7EFF0` | Main text |
| `--muted-foreground` | `#A0B0B4` | Secondary text |
| `--border` | `#304047` | Dividers |
| `--primary` | `#65B8AE` | Primary actions |
| `--primary-foreground` | `#0F2524` | Text on primary |

Do not hard-code colors inside feature components. Charts should map their series to semantic tokens and remain legible in both themes.

## Typography

- Primary: Geist Sans or a metrically similar sans-serif.
- Technical values, sequence IDs, accession numbers, run IDs: Geist Mono or another readable monospace.
- Use tabular numerals for metrics and time values.
- Default body size 14–16 px; dense data table text may be 13–14 px but must remain comfortably readable.
- Keep headings modest; the data is the focus.

## Spacing and shape

- 4 px base spacing rhythm.
- 8–12 px panel internal spacing for dense workspaces; 16–24 px for major sections.
- 8–12 px corner radius. Avoid overly rounded pill-shaped containers everywhere.
- Borders should define structure; use shadows sparingly.
- Use consistent density variants: comfortable (default), compact (optional for tables).

## Component inventory

- Application shell: Sidebar, Topbar, Workspace selector, Connection indicator, Source-mode badge.
- Navigation: Nav item, Breadcrumbs, Tabs, Command/quick search only when functional.
- Data display: Metric strip, Status badge, Data table, Pagination, Filter bar, Detail drawer, Timeline, Empty state, Alert banner.
- Visualization: Time-series chart, stacked area chart, horizontal bar chart, heatmap, allele frequency plot, chart toolbar, table alternative.
- Workflow: Run status stepper, Pipeline stage row, Batch status list, Upload/dropzone, Replay controls.
- Feedback: Toast, inline error, loading skeleton, retry control, confirmation dialog.

## Status semantics

| Status | Visual meaning | Required text |
|---|---|---|
| Healthy/completed | Green/teal | `Completed` / `Healthy` |
| Running | Blue/teal | `Running` |
| Candidate/needs review | Amber | `Candidate` / `Review needed` |
| Failed/error | Red | `Failed` |
| Unknown/not assessed | Neutral | `Not assessed` |
| Simulated | Neutral with distinct icon | `Simulated replay` / `Demo data` |

Evidence state must not be conflated with alert operational severity. A candidate may be high priority for review but remains scientifically a candidate.

## Motion

- Use short, purposeful transitions for navigation, drawers, and state changes.
- No looping pulses except a very subtle live indicator with a text label.
- Respect `prefers-reduced-motion`.
- Do not animate numeric values in a way that obscures exact readings.

## Visual QA checklist

- No horizontal overflow at supported viewports.
- Text and borders remain legible in both themes.
- Data density remains consistent between pages.
- Tables have aligned numeric columns and monospace identifiers where useful.
- Empty/loading/error states follow the same layout grid.
- No fake metrics, fake activity, or false device-connected indicator.
