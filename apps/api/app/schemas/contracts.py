import uuid
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

SourceMode = Literal["file_import", "simulated_replay", "instrument_feed"]
InputFormat = Literal["fastq", "fastq_gz", "bam", "pod5"]


class ArtifactRegisterRequest(BaseModel):
    relative_path: str = Field(min_length=1, max_length=512)
    format: InputFormat = "fastq"


class ArtifactRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    run_id: uuid.UUID | None
    storage_uri: str
    original_filename: str
    byte_size: int
    sha256: str
    format: str
    created_at: datetime


class RunCreate(BaseModel):
    sample_id: uuid.UUID
    run_code: str = Field(min_length=1, max_length=120)
    source_mode: SourceMode = "simulated_replay"
    input_artifact_id: uuid.UUID | None = None
    input_format: InputFormat = "fastq"
    pipeline_profile: str = Field(default="mvp-fastq-replay-v1", min_length=1, max_length=120)


class RunRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    sample_id: uuid.UUID
    run_code: str
    source_mode: str
    input_format: str
    status: str
    started_at: datetime | None
    ended_at: datetime | None
    replay_speed_factor: int | None
    pipeline_profile_id: str
    source_metadata_json: dict[str, Any]


class ReplayRequest(BaseModel):
    batch_size_reads: int = Field(default=250, ge=1, le=10000)
    replay_speed_factor: int = Field(default=5, ge=1, le=100)
    start_read_index: int = Field(default=0, ge=0)
    end_read_index: int | None = Field(default=None, ge=1)


class BatchRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    run_id: uuid.UUID
    ordinal: int
    batch_checksum: str
    read_count: int
    first_read_index: int
    last_read_index: int
    artifact_uri: str
    status: str
    created_at: datetime
    processed_at: datetime | None


class RunManifestRead(BaseModel):
    run_id: uuid.UUID
    run_code: str
    sample_id: uuid.UUID
    source_mode: str
    pipeline_profile: str
    artifacts: list[ArtifactRead]
    replay_settings: dict[str, Any]


class EventEnvelope(BaseModel):
    """Matches schemas/event-envelope.schema.json."""

    model_config = ConfigDict(extra="forbid")

    event_id: str
    event_type: str
    occurred_at: str
    run_id: str
    sample_id: str | None
    batch_id: str | None
    sequence: int
    source_mode: SourceMode
    payload: dict[str, Any]
    schema_version: str = "1.0"


class AnalysisAvailabilityRead(BaseModel):
    stage: str
    status: Literal["not_configured", "tool_unavailable", "unavailable", "available"]
    reason: str


class SampleTaxonomyRead(BaseModel):
    sample_id: uuid.UUID
    status: Literal["available", "not_configured", "tool_unavailable"]
    reason: str
    tool_name: str | None = None
    tool_version: str | None = None
    database_release: str | None = None
    classified_reads: int = 0
    unclassified_reads: int = 0
    ambiguous_reads: int = 0
    taxa: list[dict[str, Any]] = Field(default_factory=list)


class ToolHealthRead(BaseModel):
    name: str
    kind: Literal["tool", "database"]
    version: str
    status: Literal["available", "tool_unavailable", "not_configured"]
    detail: str


class AmrFindingItemRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    accession: str
    gene_name: str
    resistance_class: str
    mechanism: str
    evidence_state: str
    evidence_level: str
    host_linkage_status: str
    identity_pct: float
    aligned_coverage_pct: float
    alignment_length_bp: int
    supporting_reads: int
    mean_mapq: float
    ambiguity_flag: int
    ambiguity_note: str
    supporting_read_ids_json: list[str]
    database_release: str
    database_checksum: str
    tool_name: str
    tool_version: str
    checkpoint: str


class SampleAmrFindingsRead(BaseModel):
    sample_id: uuid.UUID
    status: Literal["available", "not_configured", "tool_unavailable"]
    reason: str
    findings: list[AmrFindingItemRead] = Field(default_factory=list)


class RunQcSummaryRead(BaseModel):
    run_id: uuid.UUID
    status: Literal["available", "not_configured"]
    batches_evaluated: int
    profile_version: str | None
    config_hash: str | None
    total_reads: int
    accepted_reads: int
    rejected_reads: int
    min_length: int | None
    max_length: int | None
    mean_q_score: float | None
    ambiguous_base_rate: float | None
    rejection_reasons: dict[str, int]


class AlertRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    category: str
    evidence_state: str
    operational_severity: str
    acknowledgement_status: str
    sample_id: uuid.UUID
    run_id: uuid.UUID
    subject_key: str
    title: str
    summary: str
    evidence_item_ids: list[str]
    missing_evidence_json: list[str]
    contradictory_evidence_json: list[str]
    state_history_json: list[dict[str, Any]]
    policy_version: str
    policy_config_hash: str
    acknowledged_by: str | None = None
    acknowledged_at: datetime | None = None
    acknowledgement_note: str | None = None
    created_at: datetime
    last_evaluated_at: datetime


class AlertAcknowledgeRequest(BaseModel):
    status: Literal["acknowledged", "resolved", "dismissed"] = "acknowledged"
    acknowledged_by: str | None = Field(default=None, max_length=120)
    note: str | None = Field(default=None, max_length=1000)


class EvidenceItemRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    run_id: uuid.UUID
    sample_id: uuid.UUID
    evidence_type: str
    evidence_state: str
    source_batch_ids: list[str]
    pipeline_execution_ids: list[str]
    reference_ids: list[str]
    metrics_json: dict[str, Any]
    caveats_json: dict[str, Any]
    created_at: datetime
    updated_at: datetime


class ExperimentCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    dataset_manifest_json: dict[str, Any] = Field(default_factory=dict)
    baseline_config_json: dict[str, Any] = Field(default_factory=dict)
    replay_config_json: dict[str, Any] = Field(default_factory=dict)
    labels_json: dict[str, Any] = Field(default_factory=dict)


class ExperimentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    dataset_manifest_json: dict[str, Any]
    baseline_config_json: dict[str, Any]
    replay_config_json: dict[str, Any]
    labels_json: dict[str, Any]
    created_at: datetime


class BenchmarkResultRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    experiment_id: uuid.UUID
    metric_name: str
    metric_value: float | None
    unit: str
    method_version: str
    checkpoint: str
    uncertainty_json: dict[str, Any]
    limitations: str | None
    created_at: datetime


class VariantObservationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    run_id: uuid.UUID
    sample_id: uuid.UUID
    batch_id: uuid.UUID | None
    reference_accession: str
    reference_version: str
    position: int
    ref_allele: str
    alt_allele: str
    depth: int
    ref_count: int
    alt_count: int
    allele_frequency: float | None
    mean_base_quality: float | None
    mean_mapping_quality: float | None
    forward_alt_count: int
    reverse_alt_count: int
    read_ids_json: list[str]
    phasing_linkage_json: dict[str, Any]
    callability_status: str
    filter_status: str
    uncertainty_note: str
    tool_name: str
    tool_version: str
    created_at: datetime


class SampleVariantsRead(BaseModel):
    sample_id: uuid.UUID
    status: Literal["available", "not_configured", "tool_unavailable"]
    reason: str
    variants: list[VariantObservationRead] = Field(default_factory=list)


class StrainRefinementResultRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    run_id: uuid.UUID
    sample_id: uuid.UUID
    tool_name: str
    tool_version: str
    assembly_artifact_uri: str
    assembly_checksum: str
    status: str
    haplotype_count: int | None
    strains_json: list[dict[str, Any]]
    caveats_json: dict[str, Any]
    created_at: datetime


class SampleStrainEstimatesRead(BaseModel):
    sample_id: uuid.UUID
    status: Literal["available", "not_configured", "tool_unavailable"]
    reason: str
    refinement_mode: str = "offline_assembly_only"
    estimates: list[StrainRefinementResultRead] = Field(default_factory=list)
