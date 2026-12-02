# 09 — Data model

## Design goals

- Preserve a complete provenance chain from input artifact to finding.
- Store metadata and summaries relationally.
- Keep large read files and large tool outputs in artifact storage, not in ordinary relational rows.
- Support idempotent batch processing and cumulative views.

## Core entities

### Project
- `id` UUID
- `name`
- `description`
- `created_at`, `updated_at`

### Sample
- `id` UUID
- `project_id`
- `sample_code` (unique within project)
- `source_type` (wastewater, clinical_swab, mock_community, isolate, other)
- `collected_at` nullable
- `location_label` nullable/coarsened
- `metadata_json`
- `created_at`

Do not store patient names, contact details, or other direct identifiers in MVP metadata.

### SequencingRun
- `id` UUID
- `sample_id`
- `run_code`
- `source_mode` (`file_import`, `simulated_replay`, `instrument_feed`)
- `input_format` (`fastq`, `fastq_gz`, `bam`, `pod5`, later formats)
- `status`
- `started_at`, `ended_at`
- `replay_speed_factor` nullable
- `pipeline_profile_id`
- `source_metadata_json`

### InputArtifact
- `id` UUID
- `run_id`
- `storage_uri` or safe local relative path
- `original_filename`
- `byte_size`
- `sha256`
- `format`
- `created_at`

### ReadBatch
- `id` UUID
- `run_id`
- `ordinal`
- `batch_checksum`
- `read_count`
- `first_read_index`, `last_read_index`
- `artifact_uri`
- `status`
- `created_at`, `processed_at`
- unique constraint `(run_id, ordinal)` and/or `(run_id, batch_checksum)` as appropriate

### PipelineExecution
- `id` UUID
- `run_id`, `batch_id` nullable for sample-level stages
- `stage_name`
- `pipeline_version`
- `config_hash`
- `tool_name`, `tool_version`
- `reference_name`, `reference_version`, `reference_checksum`
- `container_digest`
- `status`, `exit_code`, `started_at`, `finished_at`, `duration_ms`
- `input_manifest_json`, `parameters_json`
- `stdout_artifact_uri`, `stderr_artifact_uri`, `result_artifact_uri`

### StageObservation
Use typed tables or versioned JSON schemas for:
- QC summary.
- Taxonomic assignments/abundance summary.
- AMR candidate findings.
- Variant observations.
- Strain estimates.

Do not create one generic untyped table that loses the scientific meaning of fields.

### EvidenceItem
- `id` UUID
- `run_id`, `sample_id`
- `evidence_type`
- `evidence_state`
- `source_batch_ids`
- `pipeline_execution_ids`
- `reference_ids`
- `metrics_json` with schema version
- `caveats_json`
- `created_at`, `updated_at`

### Alert
- `id` UUID
- `category`
- `evidence_state`
- `operational_severity`
- `acknowledgement_status`
- `sample_id`, `run_id`
- `title`, `summary`
- `evidence_item_ids`
- `policy_version`, `policy_config_hash`
- `created_at`, `last_evaluated_at`

### Experiment and BenchmarkResult
Experiment stores the study design, dataset manifest, baseline, replay configuration, and labels. BenchmarkResult stores metric name/value/unit, method version, checkpoint, uncertainty/CI where available, and limitations.

## Event envelope

```json
{
  "event_id": "uuid",
  "event_type": "batch.completed",
  "occurred_at": "2026-12-02T10:30:00Z",
  "run_id": "uuid",
  "sample_id": "uuid",
  "batch_id": "uuid",
  "sequence": 42,
  "source_mode": "simulated_replay",
  "payload": {
    "stage": "qc",
    "status": "completed"
  },
  "schema_version": "1.0"
}
```

Never treat `sequence` or a timestamp as a scientific result. Events are operational notifications.
