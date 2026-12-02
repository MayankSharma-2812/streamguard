# Prompt 07 — Backend foundation and database

## Goal
Create the FastAPI backend foundation, persistence models, migrations, and service configuration.

## Read first
`docs/06_SYSTEM_ARCHITECTURE.md`, `docs/09_DATA_MODEL.md`, `docs/10_API_CONTRACT.md`, `docs/13_SECURITY_GOVERNANCE.md`, and `AGENTS.md`.

## Scope
- Create Python project with FastAPI, Pydantic, SQLAlchemy 2, Alembic, PostgreSQL driver, Redis client, structured logging, and test configuration.
- Add health/readiness endpoints.
- Create initial relational models for Project, Sample, SequencingRun, InputArtifact, ReadBatch, PipelineExecution, EvidenceItem, Alert, Experiment, and BenchmarkResult.
- Create migrations and repository/service boundaries.
- Add Docker Compose for PostgreSQL and Redis only, with persistent local volumes and safe defaults.
- Add `.env.example`; never commit `.env`.

## Constraints
Do not place read sequences in database rows. Do not implement fake scientific results. Do not execute shell commands from API request data. Do not add auth/cloud deployment unless requirements change.

## Verification
Run migrations from an empty database and test CRUD/service behavior. Add tests for unique constraints and invalid references. Report commands and actual results.
