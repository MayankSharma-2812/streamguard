# Contributing to StreamGuard

Thank you for your interest in StreamGuard. This project follows a strict **pull-request-first** workflow to maintain scientific integrity, reproducibility, and code quality.

## Before You Start

1. Read `README.md` and review the relevant module in `apps/api/` or `apps/web/`.
2. Check existing issues and pull requests to avoid duplicate work.
3. Never commit raw sequencing data (`FASTQ`, `POD5`, `FAST5`, `BAM`, `FASTA`), `.env` files, or credentials.

## Branching & Commit Conventions

- **Default branch:** `main` (protected; never push directly to `main` or force-push shared branches).
- **Branch naming:**
  - `feat/<feature-name>`
  - `fix/<bug-name>`
  - `chore/<task-name>`
  - `docs/<documentation-name>`
  - `test/<test-name>`
  - `refactor/<component-name>`
- **Commits:** Use [Conventional Commits](https://www.conventionalcommits.org/) (e.g., `feat: add incremental FASTQ ingestion`, `fix: handle duplicate read batches`, `docs: document AMR evidence model`).

## Pull Request Workflow

1. Pull the latest `main` and create a focused branch for one task or feature.
2. Implement only the requested scope, add tests, and update relevant docs.
3. Run all applicable local checks (formatting, linting, type checks, unit/integration tests, builds, and secret checks).
4. Open a pull request against `main` using `.github/pull_request_template.md`.
5. Wait for all GitHub Actions CI, CodeQL, and dependency review checks to pass.
6. Squash-merge once verified and delete the feature branch.

## Scientific Integrity Standards

- Distinguish `observed`, `candidate`, `supported`, and `validated` evidence states.
- Never claim an AMR gene detection proves expressed phenotypic resistance or host-gene linkage from sample co-occurrence alone.
- Label all synthetic, demo, or replayed data clearly in code, APIs, and UI.
- Never fabricate test results, benchmarks, or confidence scores.
