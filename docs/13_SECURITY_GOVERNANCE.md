# 13 — Security, privacy, and governance

## Deployment assumption

Local single-user research prototype. Do not expose the API or worker service to the public internet by default.

## File handling

- Configure one data root; resolve every path and reject traversal/symlink escapes where appropriate.
- Generate internal artifact IDs; do not trust arbitrary user-supplied paths.
- Restrict uploads by configurable file size and allowed formats.
- Store files under generated names, preserving the original name only as metadata.
- Compute SHA-256 and retain immutable input artifact records.
- Never execute filenames or user-provided strings as shell commands.
- Invoke tools with argument arrays, fixed binaries, controlled environment, and timeout/resource limits.

## Secrets and configuration

- Use `.env` only for local secrets; commit `.env.example` without secrets.
- Do not log secrets, access tokens, or full environment variables.
- No external analytics/telemetry by default.
- Keep user data local unless an explicitly configured export/storage provider is added.

## Bioinformatics command execution

- Avoid command injection by never using a shell string built from user input.
- Validate tool binary paths against configured allowlists.
- Use isolated working directories and controlled output paths.
- Enforce timeouts, memory/CPU limits where possible, and cancellation handling.
- Capture stdout/stderr to artifacts; redact sensitive paths in UI errors.

## Data governance

- Public datasets may still have terms and redistribution restrictions. Record license/terms and source accession.
- Do not commit large sequencing data or reference DBs.
- Avoid personal identifiers and patient metadata. Use de-identified or mock data for development.
- Apply data minimization: store only metadata needed for the research question.
- Keep source data, derived data, and synthetic data clearly separated.
- Document data retention/deletion behavior.

## Scientific safety

- This is not a clinical decision-support system.
- No treatment recommendations or antibiotic selection.
- No automated public-health notification.
- Show limitations and recommend qualified review for high-consequence interpretations.
- No claim of confirmed outbreak from single-sample signals or resistance-gene presence alone.
