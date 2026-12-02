# 06 — System architecture

## Architectural style

Use a **modular monolith with independently runnable workers** for the MVP. This gives clear boundaries without creating unnecessary operational complexity.

## Logical architecture

```mermaid
flowchart TD
    UI[React research console] --> API[FastAPI]
    UI <-->|SSE events| API
    API --> DB[(PostgreSQL)]
    API --> REDIS[(Redis Streams)]
    API --> FS[(Local artifact storage)]
    REPLAY[FASTQ replay / file adapter] --> REDIS
    REDIS --> INGEST[Ingestion worker]
    INGEST --> QC[QC worker]
    QC --> TAX[Taxonomy worker]
    QC --> AMR[AMR evidence worker]
    TAX --> AGG[Aggregation and evidence policy]
    AMR --> AGG
    AGG --> DB
    AGG --> REDIS
    DB --> API
    FS --> INGEST
```

## Core runtime components

### Web application

Displays state, accepts user actions, subscribes to run events, and queries authoritative records. It never executes bioinformatics tools.

### API service

- FastAPI REST API and SSE event endpoint.
- Validates inputs and authorizes paths under configured data root.
- Creates projects, samples, runs, replay jobs, and exports.
- Reads/writes metadata through SQLAlchemy.
- Publishes work to Redis Streams.
- Does not perform heavy sequence analysis inside request handlers.

FastAPI's own guidance distinguishes small background tasks from heavy computation that should run in an external worker/queue: https://fastapi.tiangolo.com/tutorial/background-tasks/.

### Ingestion/replay service

- Reads FASTQ incrementally.
- Creates bounded batches and immutable manifests.
- Writes the original input artifact to configured storage or references it by path and checksum.
- Publishes batch-ready messages.
- Uses deterministic IDs and checksums for idempotency.

### Bioinformatics workers

Separate worker processes execute QC, taxonomy, AMR evidence, and later variant/assembly tasks. Each adapter has a stable interface, structured result schema, timeouts, and explicit tool/database version capture.

### Event publisher

A small service or API component consumes persisted event/outbox records and delivers them through SSE. Persisting run events before emitting them reduces lost-update risk. The browser must reconcile through REST after reconnect.

### Storage

- PostgreSQL: projects, samples, runs, batch manifests, stage executions, summary observations, alerts, provenance.
- Local filesystem: FASTQ/POD5/BAM input artifacts, tool outputs, alignments, reports, large intermediate files.
- Redis: queue/stream coordination and short-lived operational state; not the permanent scientific source of truth.

## Data flow

1. User creates a run with a source file and processing profile.
2. API computes or verifies file checksum and persists run metadata.
3. Replay service parses records in bounded memory and writes each batch manifest.
4. A batch event is added to the Redis stream.
5. A consumer group assigns the batch to a worker.
6. Worker runs one pipeline stage, saves durable output and execution provenance.
7. Worker emits a stage-completed event and acknowledges the stream item only after persistence.
8. Aggregator updates cumulative summaries with idempotent upserts.
9. Evidence policy evaluates state transitions under a versioned configuration.
10. SSE publishes updates; frontend refreshes relevant REST resources.

## Delivery semantics

Assume at-least-once message delivery. Achieve effectively-once output through idempotency keys and transactional persistence, not by assuming a queue delivers exactly once.

Recommended idempotency key:

`run_id + batch_checksum + stage_name + pipeline_version + config_hash`

Use a transactional outbox or equivalent persisted event pattern for database changes that must generate notifications.

## Resource management

- Configurable worker concurrency; default conservative for a 16 GB developer laptop.
- Per-tool timeout and cancellation policy.
- CPU/memory limits for containers where possible.
- Do not build huge Kraken/CARD databases by default.
- Keep input and output paths inside a configured root and prevent path traversal.

## Deployment modes

### Development

Vite dev server, FastAPI, PostgreSQL, Redis, local data volume. External bioinformatics binaries may be optional and marked unavailable.

### Reproducible research run

Run workers and tools through pinned container images or locked environments; record image digest and parameters.

### Future institutional deployment

Object storage, managed database/queue, auth, RBAC, audit trail, and security review. Not part of MVP.
