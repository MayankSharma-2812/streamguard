# StreamGuard

**Local-first streaming bioinformatics platform for incremental Nanopore sequencing analysis, antimicrobial resistance (AMR) candidate evidence, and reproducible genomic surveillance.**

> **Research Prototype Notice:** StreamGuard is a local research platform, not a clinical diagnostic device or public-health authority. Detection of an AMR-associated sequence is not proof of phenotypic resistance, sample-level co-occurrence does not establish host linkage, and alerts do not constitute outbreak confirmation.

---

## Overview

Long-read Nanopore sequencing produces reads incrementally over hours, yet standard metagenomic and AMR pipelines typically wait for an entire run to finish before producing interpretable results. When analyzing mixed microbial populations (such as wastewater or mock communities), early read batches are noisy and host-gene linkage is ambiguous.

StreamGuard models **incremental, reproducible evidence accumulation**:
- **Deterministic FASTQ / gzip Replay:** Memory-bounded streaming parser producing immutable, checksummed read batches over Redis Streams (`simulated_replay` or `file_import`).
- **Idempotent Bioinformatics Workers:**
  - **QC Worker:** Pre-filter and post-filter read counts, length distributions, Phred+33 quality summaries, and ambiguous-base rates.
  - **Taxonomy Adapter (`Kraken2`):** Bounded batch classification with rank-supported reporting and explicit `tool_unavailable` / `not_configured` states.
  - **AMR Evidence Adapter (`minimap2 -x map-ont`):** Versioned nucleotide catalog matching with read deduplication, homologous-allele ambiguity flagging, and confirmatory adapter boundaries (`CARD RGI`, `NCBI AMRFinderPlus`) restricted to assembled contigs/genomes.
  - **Variant & Strain Refinement:** Per-position variant observation with explicit callability/uncertainty (`callable`, `low_depth`, `uncallable`, `STRAND_BIAS`, `LOW_QUAL`) and an offline `metaFlye` + `Strainy` de novo assembly boundary.
- **Versioned Cumulative Evidence & Alert Policy:** Evaluates `observed → candidate → supported → validated` transitions under configurable, hashed policies while keeping **operational severity** and **acknowledgement** strictly separate from scientific evidence state.
- **Real-Time Research Console:** React + TypeScript UI connected to FastAPI + Server-Sent Events (SSE) with sequence-gap detection, runtime Zod validation, and an explicit isolated **Demo Mode** toggle.

---

## Tech Stack

| Layer | Implementation |
|---|---|
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4, TanStack Query & Table, Apache ECharts, Zustand, Zod |
| **Backend API** | Python 3.11+, FastAPI, Pydantic v2, SQLAlchemy 2, Alembic |
| **Persistence & Queue** | PostgreSQL 16, Redis 7 (Streams consumer groups), Server-Sent Events (SSE) |
| **Schemas & Contracts** | JSON Schema Draft 2020-12 ([event-envelope.schema.json](schemas/event-envelope.schema.json)) |
| **Infrastructure & CI** | Docker Compose (`infra/`), GitHub Actions (CI, CodeQL, Dependency Review) |

---

## Repository Structure

```text
streamguard/
├── .github/                  # CI workflows, CodeQL, PR/issue templates
├── apps/
│   ├── api/                  # FastAPI backend, SQLAlchemy models, Alembic migrations, workers & tests
│   └── web/                  # React + TypeScript research console, Vitest & Playwright E2E tests
├── infra/                    # Docker Compose for PostgreSQL 16 and Redis 7
├── packages/schemas/         # Shared schema definitions
├── schemas/                  # Event envelope JSON Schema
├── .env.example              # Environment template (copy to .env; never commit .env)
├── CHANGELOG.md
├── CODE_OF_CONDUCT.md
├── CONTRIBUTING.md
├── LICENSE
├── README.md
└── SECURITY.md
```

---

## Quick Start

### Prerequisites
- **Docker** (for PostgreSQL 16 and Redis 7)
- **Python 3.11+**
- **Node.js 20+ (LTS)** and **npm**

### 1. Start Infrastructure
```bash
cp .env.example .env
docker compose -f infra/docker-compose.yml up -d
```

### 2. Run Backend API & Migrations
```bash
cd apps/api
python -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

Health & readiness endpoints:
- `GET http://127.0.0.1:8000/api/v1/health`
- `GET http://127.0.0.1:8000/api/v1/ready`

### 3. Run Frontend Console
```bash
cd apps/web
npm ci
npm run dev
```

Open `http://localhost:5173`. The console connects to the live FastAPI backend by default and provides an explicit **Demo Mode** toggle in the header for exploring isolated fixture datasets.

### 4. Full-Stack Docker Deployment
```bash
cp .env.example .env
docker compose -f infra/docker-compose.yml -f infra/docker-compose.prod.yml up -d --build
```
- **Web Console + Nginx Reverse Proxy:** `http://localhost:8080`
- **FastAPI Backend:** `http://127.0.0.1:8000` (`alembic upgrade head` runs automatically on container startup)

---

## Testing & Verification

### Backend (`apps/api`)
```bash
ruff check .
ruff format --check .
mypy .
pytest -v
```

### Frontend (`apps/web`)
```bash
npm run lint
npm run typecheck
npm run build
npm test -- --run
npm run test:e2e
```

---

## Scientific Boundaries & Data Policy

- **No Fabricated Results:** Missing bioinformatics binaries (`kraken2`, `minimap2`, `flye`, `strainy`) or missing reference databases report `tool_unavailable` or `not_configured` explicitly.
- **No Uncalibrated Probabilities:** Evidence states are governed by explicit, versioned configuration hashes rather than arbitrary confidence percentages.
- **No Raw Data in Git:** Never commit `.env` files, `FASTQ`, `POD5`, `FAST5`, `BAM`, `FASTA`, or large reference databases.

---

## Contributing & License

Contributions follow a pull-request-first workflow on `main`. See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md) for guidelines, and [LICENSE](LICENSE) for the MIT License.


---

## Citation

If you use StreamGuard in your research, please cite it using [CITATION.cff](CITATION.cff). A JOSS-formatted manuscript draft is available in [paper/paper.md](paper/paper.md).
