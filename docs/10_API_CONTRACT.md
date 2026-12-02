# 10 — API contract

Base path: `/api/v1`  
API format: JSON over HTTP; SSE for run events. Maintain OpenAPI as the executable contract.

## Initial endpoints

### Projects and samples
- `GET /projects`
- `POST /projects`
- `GET /projects/{project_id}`
- `GET /projects/{project_id}/samples`
- `POST /projects/{project_id}/samples`
- `GET /samples/{sample_id}`

### Runs
- `GET /runs`
- `POST /runs`
- `GET /runs/{run_id}`
- `POST /runs/{run_id}/replay` — start a replay using a previously registered artifact and replay configuration.
- `POST /runs/{run_id}/pause` — only if pause is implemented end-to-end.
- `POST /runs/{run_id}/resume` — only if pause is implemented end-to-end.
- `POST /runs/{run_id}/cancel`
- `GET /runs/{run_id}/batches`
- `GET /runs/{run_id}/events` — SSE.
- `GET /runs/{run_id}/manifest`

### Artifacts
- `POST /artifacts` — controlled multipart upload or registered local artifact, depending on local deployment mode.
- `GET /artifacts/{artifact_id}`

For local path registration, validate that resolved paths remain under the configured data root. Never accept arbitrary executable paths or shell strings from the API.

### Analysis
- `GET /runs/{run_id}/qc`
- `GET /samples/{sample_id}/taxonomy`
- `GET /samples/{sample_id}/amr-findings`
- `GET /samples/{sample_id}/variants`
- `GET /samples/{sample_id}/strain-estimates`

Unavailable analysis stages should return an explicit availability/configuration state, not fake empty scientific results.

### Alerts and experiments
- `GET /alerts`
- `GET /alerts/{alert_id}`
- `POST /alerts/{alert_id}/acknowledge`
- `GET /experiments`
- `POST /experiments`
- `GET /experiments/{experiment_id}`
- `GET /experiments/{experiment_id}/benchmarks`
- `POST /experiments/{experiment_id}/export`

## Run creation request example

```json
{
  "sample_id": "uuid",
  "run_code": "WASTE-001-R1",
  "source_mode": "simulated_replay",
  "input_artifact_id": "uuid",
  "input_format": "fastq",
  "pipeline_profile": "mvp-fastq-replay-v1"
}
```

## Replay request example

```json
{
  "batch_size_reads": 250,
  "replay_speed_factor": 5,
  "start_read_index": 0,
  "end_read_index": null
}
```

The API must label this as simulated replay and preserve the replay settings in the run manifest.

## SSE contract

Content type: `text/event-stream`.

Example:

```text
event: batch.completed
id: 42
data: {"event_id":"uuid","run_id":"uuid","batch_id":"uuid","sequence":42,"source_mode":"simulated_replay","payload":{"read_count":250,"stage":"qc","status":"completed"},"schema_version":"1.0"}

```

Requirements:
- Use a stable event ID/cursor and support reconnect where practical.
- Send heartbeat comments at an appropriate interval.
- Do not stream raw read sequences or large payloads.
- Browser must refetch authoritative resources after reconnect and on sequence gaps.
- Handle duplicate event IDs idempotently.

## Error envelope

```json
{
  "error": {
    "code": "INVALID_FASTQ",
    "message": "The input contains records with mismatched sequence and quality lengths.",
    "correlation_id": "uuid",
    "details": {
      "record_index": 21
    }
  }
}
```

Do not leak local secrets, absolute filesystem paths, stack traces, or sensitive metadata in client-facing errors.

## API compatibility

- Version breaking changes under `/api/v2` or document a migration strategy.
- Keep Pydantic schema and OpenAPI response models aligned.
- Add contract tests for event and response schemas.
