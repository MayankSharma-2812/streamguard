# StreamGuard

**Reproducible streaming bioinformatics platform for incremental Nanopore sequencing analysis, antimicrobial resistance profiling, mixed-population research, and evidence-based genomic surveillance.**

[![CI](https://github.com/MayankSharma-2812/streamguard/actions/workflows/ci.yml/badge.svg)](https://github.com/MayankSharma-2812/streamguard/actions/workflows/ci.yml)
[![CodeQL](https://github.com/MayankSharma-2812/streamguard/actions/workflows/codeql.yml/badge.svg)](https://github.com/MayankSharma-2812/streamguard/actions/workflows/codeql.yml)

> [!WARNING]
> **Project Status: Pre-Alpha (Repository & Specification Phase)**
> StreamGuard is currently in repository initialization and architecture specification. Application services (`apps/web`, `apps/api`) and bioinformatics workers are not yet implemented. Real-time sequencing, validated AMR detection, and outbreak prediction are **not** implemented or clinically validated.

---

## Problem Statement

Long-read Nanopore sequencing generates reads incrementally over hours, yet most metagenomic and antimicrobial resistance (AMR) workflows wait for an entire run to finish before producing interpretable results. When researchers analyze mixed microbial populations (such as wastewater or mock communities), early read batches are noisy, host-gene linkage is ambiguous, and ad-hoc scripts rarely preserve the provenance, parameters, and versioned evidence states required for reproducible science.

## Research Motivation

StreamGuard is designed as a **local-first, reproducible research prototype** to study:

1. **Incremental evidence accumulation:** How taxonomic signals and AMR-associated sequence evidence evolve batch-by-batch during simulated or live-style Nanopore read arrival.
2. **Evidence-state discipline:** Separating `observed`, `candidate`, `supported`, and `validated` states under explicit, versioned policies rather than opaque confidence percentages.
3. **Mixed-population resolution:** Exploring strain-level and host-context boundaries without overclaiming host-gene linkage from sample-level co-occurrence.
4. **Reproducible execution:** Capturing dataset manifests, SHA-256 checksums, tool/database versions, and immutable run records for every experiment.

---

## Technology Stack

| Layer | Planned Choice |
|---|---|
| Frontend | React + TypeScript + Vite (`apps/web/`) |
| Styling & UI | Tailwind CSS v4 + shadcn/ui |
| Charts & Tables | Apache ECharts, TanStack Table |
| Backend API | Python + FastAPI + Pydantic (`apps/api/`) |
| Persistence | PostgreSQL + SQLAlchemy 2 + Alembic |
| Queue & Streaming | Redis Streams consumer groups + Server-Sent Events (SSE) |
| Bioinformatics | Versioned CLI tool adapters (QC, taxonomy, AMR evidence) |
| Schemas | JSON Schema (`schemas/`, `packages/schemas/`) |
| Infrastructure | Docker & local-first orchestration (`infra/`) |

---

## Features & Planned Features

### Currently Available in This Repository

- Complete product, UX/UI, architecture, bioinformatics pipeline, and research governance specifications in `docs/`.
- Numbered Antigravity implementation prompts in `prompts/`.
- Event envelope JSON Schema in `schemas/event-envelope.schema.json`.
- GitHub Actions CI, CodeQL, dependency review, Dependabot, and PR-first governance.

### Planned Implementation Roadmap

1. **Frontend Console:** Navigable React + TypeScript research console with clearly labeled `DEMO / SIMULATED` fixtures.
2. **API & Event Stream:** FastAPI backend, PostgreSQL persistence, run lifecycle management, and SSE event delivery.
3. **FASTQ Replay & Ingestion:** Deterministic, bounded-memory FASTQ batch replay with idempotent processing.
4. **Bioinformatics Adapters:** Versioned adapters for read QC, taxonomic classification, and AMR evidence extraction.
5. **Cumulative Evidence & Alerts:** Versioned alert policies with explicit evidence states and calibrated thresholds.
6. **Future Research Extensions:** Strain phasing/reconstruction, POD5/Dorado/MinKNOW integration, and multi-sample surveillance.

---

## System Architecture

```mermaid
flowchart TD
    UI["React Research Console (apps/web)"] --> API["FastAPI Service (apps/api)"]
    UI <-->|SSE Events| API
    API --> DB[(PostgreSQL)]
    API --> REDIS[(Redis Streams)]
    API --> FS[(Local Artifact Storage)]
    REPLAY["FASTQ Replay / File Adapter"] --> REDIS
    REDIS --> INGEST["Ingestion Worker"]
    INGEST --> QC["QC Worker"]
    QC --> TAX["Taxonomy Worker"]
    QC --> AMR["AMR Evidence Worker"]
    TAX --> AGG["Aggregation & Evidence Policy"]
    AMR --> AGG
    AGG --> DB
    AGG --> REDIS
    DB --> API
    FS --> INGEST
```

## Data Flow

```mermaid
flowchart LR
    A["1. Create Run + Checksum"] --> B["2. Bounded FASTQ Batching"]
    B --> C["3. Redis Stream Dispatch"]
    C --> D["4. Idempotent Worker Stage"]
    D --> E["5. Persist Provenance & Outputs"]
    E --> F["6. Cumulative Evidence Policy"]
    F --> G["7. SSE Update + REST Reconcile"]
```

---

## Repository Structure

```text
streamguard/
├── .agents/rules/           # Workspace engineering, bioinformatics, and integrity rules
├── .github/                 # CI/CD workflows, CodeQL, Dependabot, issue & PR templates
├── apps/
│   ├── api/                 # FastAPI backend (planned)
│   └── web/                 # React + TypeScript frontend (planned)
├── docs/                    # Architecture, PRD, UX/UI, pipeline, and research docs
├── infra/                   # Docker and operational configuration (planned)
├── packages/
│   └── schemas/             # Shared API and data contracts (planned)
├── prompts/                 # Numbered Antigravity implementation prompts
├── schemas/                 # Event envelope JSON Schema
├── AGENTS.md                # Workspace instructions for AI-assisted development
├── CHANGELOG.md
├── CODE_OF_CONDUCT.md
├── CONTRIBUTING.md
├── SECURITY.md
└── README.md
```

---

## Installation, Development & Testing

> [!NOTE]
> Application code in `apps/web/` and `apps/api/` is not yet implemented. The commands below describe the planned local development workflow once the corresponding implementation prompts are completed.

### Prerequisites (Planned)

- **Node.js** (LTS) and **npm** for `apps/web/`
- **Python 3.11+** for `apps/api/`
- **PostgreSQL** and **Redis** (local or via Docker in `infra/`)
- Copy `.env.example` to `.env` for local configuration (never commit `.env`)

### Development & Testing (Planned)

- **Frontend (`apps/web/`):** `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`
- **Backend (`apps/api/`):** `ruff check .`, `ruff format --check .`, `pytest`
- **Schemas:** Validated automatically in CI via `check-jsonschema` / Python `jsonschema`

### Documentation Pack Orientation

1. Read [`AGENTS.md`](AGENTS.md) and [`docs/00_UI_UX_BRAINSTORM.md`](docs/00_UI_UX_BRAINSTORM.md).
2. Read [`docs/01_PRODUCT_BRIEF.md`](docs/01_PRODUCT_BRIEF.md), [`docs/02_PRD.md`](docs/02_PRD.md), [`docs/03_UX_UI_SPEC.md`](docs/03_UX_UI_SPEC.md), and [`docs/04_DESIGN_SYSTEM.md`](docs/04_DESIGN_SYSTEM.md).
3. Read [`docs/06_SYSTEM_ARCHITECTURE.md`](docs/06_SYSTEM_ARCHITECTURE.md) and [`docs/07_BIOINFORMATICS_PIPELINE.md`](docs/07_BIOINFORMATICS_PIPELINE.md) before implementing backend workers.
4. Execute prompts in [`prompts/`](prompts/PROMPT_INDEX.md) sequentially, one PR per prompt.

---

## Dataset Sources & Citations

See [`docs/08_DATA_SOURCES.md`](docs/08_DATA_SOURCES.md) and [`docs/18_REFERENCES.md`](docs/18_REFERENCES.md) for full provenance and download governance:

- **Indian Wastewater AMR Surveillance (`PRJNA1216731`):** NCBI BioProject ([PRJNA1216731](https://www.ncbi.nlm.nih.gov/bioproject/PRJNA1216731)) — Nanopore wastewater metagenomic reads for real-world AMR and microbial diversity exploration.
- **ZymoBIOMICS Gut Microbiome Standard (`PRJNA804004`):** NCBI BioProject ([PRJNA804004](https://www.ncbi.nlm.nih.gov/bioproject/PRJNA804004)) — Mock-community long-read sequencing dataset used in the Strainy study ([Nature Methods, 2024](https://www.nature.com/articles/s41592-024-02424-1)).
- **Supplementary Learning Datasets:** DRIAMS ([Dryad DOI: 10.5061/dryad.bzkh1899q](https://datadryad.org/dataset/doi:10.5061/dryad.bzkh1899q)), Human Microbiome Project ([HMP Portal](https://portal.hmpdacc.org/)).

**Data Policy:** Never commit `FASTQ`, `POD5`, `FAST5`, `BAM`, `FASTA`, large reference databases, or human-derived/private metadata to Git.

---

## Scientific Limitations & Disclaimers

- StreamGuard is a **research prototype**, not a clinical diagnostic device or public-health authority.
- A replayed FASTQ file simulates incremental read arrival; it is not a live sequencer connection.
- Detection of an AMR-associated sequence is **not** proof of expressed phenotypic resistance or treatment failure.
- Finding a bacterium and an AMR gene in the same mixed sample does **not** prove the bacterium carries that gene.
- A resistance-marker alert is **not** an outbreak declaration.
- Numeric alert thresholds must be explicit, versioned, and calibrated against labeled validation data; no universal confidence score is claimed.
- Synthetic or demo data must always be visibly labeled (`DEMO / SIMULATED`) and never mixed silently with real sequencing results.

---

## Screenshots

_UI screenshots and run-monitor recordings will be added here once `apps/web/` is implemented._

| View | Status |
|---|---|
| Overview & Run Monitor | Planned (Placeholder) |
| Sample Taxonomy & AMR Explorer | Planned (Placeholder) |
| Strain Alerts & Evidence Drawer | Planned (Placeholder) |

---

## Contributing

Contributions follow a strict **pull-request-first** workflow on `main`. See [`CONTRIBUTING.md`](CONTRIBUTING.md) for branch naming, Conventional Commits, validation requirements, and review standards, and [`SECURITY.md`](SECURITY.md) for vulnerability reporting.

## License

License status: **Not yet selected** (pending maintainer decision). No open-source license has been applied yet.
