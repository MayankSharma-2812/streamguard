# StreamGuard workspace instructions

## Before editing
- Read the relevant files in `docs/` and the current numbered prompt in `prompts/`.
- For any multi-file or architectural task, present a concise plan first. Do not begin implementation until the plan is internally consistent with the specifications.
- Inspect the existing repository and preserve working code. Do not overwrite or recreate files without first understanding them.
- Treat `docs/` as the source of truth. If implementation requires a change to a requirement or architecture, explain it and update `docs/17_DECISIONS.md`.

## Product and scientific integrity
- This is a research prototype, not a clinical diagnostic device or public-health authority.
- Never describe an AMR gene detection as proof of expressed resistance or treatment failure.
- Never describe a sample-level co-occurrence as proof that a gene belongs to a particular organism.
- Never call a marker detection an outbreak. Outbreak-level interpretation requires multiple samples, time/location metadata, strain-level evidence, and epidemiological review.
- Distinguish `observed`, `candidate`, `supported`, and `validated` evidence states. `validated` means passed a documented, versioned research validation protocol; it does not mean clinically validated.
- Never invent scientific results, datasets, sequence counts, accuracy, precision, recall, latency, confidence values, or benchmarks.
- Mark all fixtures, synthetic inputs, simulated replay, and mock results prominently in the interface and API.
- No arbitrary confidence percentage or alert threshold. Store threshold configuration and version; calibrate it against labelled data before making performance claims.
- Do not download or process large public datasets without explicit user instruction. Build a small-fixture path first.

## Engineering principles
- Build in small, reviewable vertical slices.
- Prefer a modular monolith with separate worker processes over premature microservices.
- Do not store every read sequence as a relational database row. Store input artifacts and checksums; persist compact batch summaries and selected evidence references.
- Use idempotent batch processing. A retry must not double-count results.
- Acknowledge Redis Stream messages only after successful, durable stage output persistence.
- Keep raw data, derived results, reference databases, and logs separate.
- Keep the API, frontend, and bioinformatics adapters behind stable contracts.
- Do not execute arbitrary shell commands from API input. Use fixed executable paths, validated arguments, timeouts, resource limits, and controlled working directories.
- Pin tool versions and reference database releases. Record all parameters and checksums per pipeline execution.
- No hardcoded credentials, tokens, local absolute paths, or developer-specific settings.

## Frontend quality bar
- Follow `docs/03_UX_UI_SPEC.md` and `docs/04_DESIGN_SYSTEM.md`.
- Avoid generic AI-dashboard styling, excessive cards, purple gradients, decorative glows, giant headings, and meaningless animations.
- Use semantic HTML, keyboard-accessible controls, visible focus states, sufficient contrast, and text labels in addition to color.
- Every asynchronous view must include loading, empty, error, stale/disconnected, and populated states as relevant.
- Every chart must have a useful title, units, time range, explanation, and accessible tabular alternative or downloadable data.
- Demo data must have a persistent and unmistakable `DEMO / SIMULATED` label.
- Do not render placeholder metrics that look real.

## Verification and reporting
- Add or update tests for every meaningful behavior.
- Run relevant lint, type-check, unit, integration, and end-to-end checks available in the repository.
- Do not claim a command passed unless it was actually run and its result was inspected.
- Report files changed, commands executed, test results, known limitations, and next steps.
- Do not hide skipped tests, failed tests, or unavailable external tools.

## Code style
- Use clear names, small functions, explicit types, predictable error handling, and minimal dependencies.
- Avoid comments unless they explain non-obvious scientific assumptions or non-obvious implementation constraints.
- Keep generated files and large datasets out of version control.
