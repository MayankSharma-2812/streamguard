import uuid
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import (
    BigInteger,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import JSON

from app.db.base import Base

JsonType = JSON().with_variant(JSONB(), "postgresql")


def utc_now() -> datetime:
    return datetime.now(UTC)


class Project(Base):
    __tablename__ = "projects"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(200), unique=True, nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    samples: Mapped[list["Sample"]] = relationship(
        back_populates="project", cascade="all, delete-orphan"
    )


class Sample(Base):
    __tablename__ = "samples"
    __table_args__ = (UniqueConstraint("project_id", "sample_code", name="uq_sample_project_code"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False
    )
    sample_code: Mapped[str] = mapped_column(String(120), nullable=False)
    source_type: Mapped[str] = mapped_column(String(64), nullable=False)
    collected_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    location_label: Mapped[str | None] = mapped_column(String(200), nullable=True)
    metadata_json: Mapped[dict[str, Any]] = mapped_column(JsonType, default=dict, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )

    project: Mapped["Project"] = relationship(back_populates="samples")
    runs: Mapped[list["SequencingRun"]] = relationship(
        back_populates="sample", cascade="all, delete-orphan"
    )


class SequencingRun(Base):
    __tablename__ = "sequencing_runs"
    __table_args__ = (UniqueConstraint("sample_id", "run_code", name="uq_run_sample_code"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    sample_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("samples.id", ondelete="CASCADE"), nullable=False
    )
    run_code: Mapped[str] = mapped_column(String(120), nullable=False)
    source_mode: Mapped[str] = mapped_column(String(32), nullable=False)
    input_format: Mapped[str] = mapped_column(String(32), nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="queued", nullable=False)
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    replay_speed_factor: Mapped[int | None] = mapped_column(Integer, nullable=True)
    pipeline_profile_id: Mapped[str] = mapped_column(String(120), nullable=False)
    source_metadata_json: Mapped[dict[str, Any]] = mapped_column(
        JsonType, default=dict, nullable=False
    )

    sample: Mapped["Sample"] = relationship(back_populates="runs")
    artifacts: Mapped[list["InputArtifact"]] = relationship(
        back_populates="run", cascade="all, delete-orphan"
    )
    batches: Mapped[list["ReadBatch"]] = relationship(
        back_populates="run", cascade="all, delete-orphan"
    )


class InputArtifact(Base):
    __tablename__ = "input_artifacts"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    run_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("sequencing_runs.id", ondelete="SET NULL"), nullable=True
    )
    storage_uri: Mapped[str] = mapped_column(String(512), nullable=False)
    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    byte_size: Mapped[int] = mapped_column(BigInteger, nullable=False)
    sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    format: Mapped[str] = mapped_column(String(32), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )

    run: Mapped["SequencingRun | None"] = relationship(back_populates="artifacts")


class ReadBatch(Base):
    __tablename__ = "read_batches"
    __table_args__ = (
        UniqueConstraint("run_id", "ordinal", name="uq_batch_run_ordinal"),
        UniqueConstraint("run_id", "batch_checksum", name="uq_batch_run_checksum"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    run_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("sequencing_runs.id", ondelete="CASCADE"), nullable=False
    )
    ordinal: Mapped[int] = mapped_column(Integer, nullable=False)
    batch_checksum: Mapped[str] = mapped_column(String(64), nullable=False)
    read_count: Mapped[int] = mapped_column(Integer, nullable=False)
    first_read_index: Mapped[int] = mapped_column(Integer, nullable=False)
    last_read_index: Mapped[int] = mapped_column(Integer, nullable=False)
    artifact_uri: Mapped[str] = mapped_column(String(512), nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="queued", nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )
    processed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    run: Mapped["SequencingRun"] = relationship(back_populates="batches")


class PipelineExecution(Base):
    __tablename__ = "pipeline_executions"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    run_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("sequencing_runs.id", ondelete="CASCADE"), nullable=False
    )
    batch_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("read_batches.id", ondelete="SET NULL"), nullable=True
    )
    stage_name: Mapped[str] = mapped_column(String(64), nullable=False)
    pipeline_version: Mapped[str] = mapped_column(String(64), nullable=False)
    config_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    tool_name: Mapped[str] = mapped_column(String(120), nullable=False)
    tool_version: Mapped[str] = mapped_column(String(64), nullable=False)
    reference_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    reference_version: Mapped[str | None] = mapped_column(String(64), nullable=True)
    reference_checksum: Mapped[str | None] = mapped_column(String(64), nullable=True)
    container_digest: Mapped[str | None] = mapped_column(String(128), nullable=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False)
    exit_code: Mapped[int | None] = mapped_column(Integer, nullable=True)
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    duration_ms: Mapped[int | None] = mapped_column(Integer, nullable=True)
    input_manifest_json: Mapped[dict[str, Any]] = mapped_column(
        JsonType, default=dict, nullable=False
    )
    parameters_json: Mapped[dict[str, Any]] = mapped_column(JsonType, default=dict, nullable=False)
    stdout_artifact_uri: Mapped[str | None] = mapped_column(String(512), nullable=True)
    stderr_artifact_uri: Mapped[str | None] = mapped_column(String(512), nullable=True)
    result_artifact_uri: Mapped[str | None] = mapped_column(String(512), nullable=True)


class EvidenceItem(Base):
    __tablename__ = "evidence_items"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    run_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("sequencing_runs.id", ondelete="CASCADE"), nullable=False
    )
    sample_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("samples.id", ondelete="CASCADE"), nullable=False
    )
    evidence_type: Mapped[str] = mapped_column(String(64), nullable=False)
    evidence_state: Mapped[str] = mapped_column(String(32), default="observed", nullable=False)
    source_batch_ids: Mapped[list[str]] = mapped_column(JsonType, default=list, nullable=False)
    pipeline_execution_ids: Mapped[list[str]] = mapped_column(
        JsonType, default=list, nullable=False
    )
    reference_ids: Mapped[list[str]] = mapped_column(JsonType, default=list, nullable=False)
    metrics_json: Mapped[dict[str, Any]] = mapped_column(JsonType, default=dict, nullable=False)
    schema_version: Mapped[str] = mapped_column(String(32), default="1.0", nullable=False)
    caveats_json: Mapped[dict[str, Any]] = mapped_column(JsonType, default=dict, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )


class Alert(Base):
    __tablename__ = "alerts"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    category: Mapped[str] = mapped_column(String(64), nullable=False)
    evidence_state: Mapped[str] = mapped_column(String(32), default="observed", nullable=False)
    operational_severity: Mapped[str] = mapped_column(String(32), default="low", nullable=False)
    acknowledgement_status: Mapped[str] = mapped_column(String(32), default="open", nullable=False)
    sample_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("samples.id", ondelete="CASCADE"), nullable=False
    )
    run_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("sequencing_runs.id", ondelete="CASCADE"), nullable=False
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    evidence_item_ids: Mapped[list[str]] = mapped_column(JsonType, default=list, nullable=False)
    subject_key: Mapped[str] = mapped_column(String(200), default="default", nullable=False)
    missing_evidence_json: Mapped[list[str]] = mapped_column(JsonType, default=list, nullable=False)
    contradictory_evidence_json: Mapped[list[str]] = mapped_column(
        JsonType, default=list, nullable=False
    )
    state_history_json: Mapped[list[dict[str, Any]]] = mapped_column(
        JsonType, default=list, nullable=False
    )
    acknowledged_by: Mapped[str | None] = mapped_column(String(120), nullable=True)
    acknowledged_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    acknowledgement_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    policy_version: Mapped[str] = mapped_column(String(64), nullable=False)
    policy_config_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )
    last_evaluated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )


class Experiment(Base):
    __tablename__ = "experiments"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(200), unique=True, nullable=False)
    dataset_manifest_json: Mapped[dict[str, Any]] = mapped_column(
        JsonType, default=dict, nullable=False
    )
    baseline_config_json: Mapped[dict[str, Any]] = mapped_column(
        JsonType, default=dict, nullable=False
    )
    replay_config_json: Mapped[dict[str, Any]] = mapped_column(
        JsonType, default=dict, nullable=False
    )
    labels_json: Mapped[dict[str, Any]] = mapped_column(JsonType, default=dict, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )

    benchmarks: Mapped[list["BenchmarkResult"]] = relationship(
        back_populates="experiment", cascade="all, delete-orphan"
    )


class BenchmarkResult(Base):
    __tablename__ = "benchmark_results"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    experiment_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("experiments.id", ondelete="CASCADE"), nullable=False
    )
    metric_name: Mapped[str] = mapped_column(String(120), nullable=False)
    metric_value: Mapped[float | None] = mapped_column(Float, nullable=True)
    unit: Mapped[str] = mapped_column(String(64), nullable=False)
    method_version: Mapped[str] = mapped_column(String(64), nullable=False)
    checkpoint: Mapped[str] = mapped_column(String(64), nullable=False)
    uncertainty_json: Mapped[dict[str, Any]] = mapped_column(JsonType, default=dict, nullable=False)
    limitations: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )

    experiment: Mapped["Experiment"] = relationship(back_populates="benchmarks")


class RunEvent(Base):
    """Persisted outbox event conforming to schemas/event-envelope.schema.json."""

    __tablename__ = "run_events"
    __table_args__ = (UniqueConstraint("run_id", "sequence", name="uq_run_event_sequence"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    run_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("sequencing_runs.id", ondelete="CASCADE"), nullable=False
    )
    sample_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, nullable=True)
    batch_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, nullable=True)
    sequence: Mapped[int] = mapped_column(Integer, nullable=False)
    event_type: Mapped[str] = mapped_column(String(64), nullable=False)
    source_mode: Mapped[str] = mapped_column(String(32), nullable=False)
    payload_json: Mapped[dict[str, Any]] = mapped_column(JsonType, default=dict, nullable=False)
    schema_version: Mapped[str] = mapped_column(String(16), default="1.0", nullable=False)
    occurred_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )


class QcSummary(Base):
    """Typed per-batch QC summary preserving pre-filter and post-filter counts."""

    __tablename__ = "qc_summaries"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    run_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("sequencing_runs.id", ondelete="CASCADE"), nullable=False
    )
    batch_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("read_batches.id", ondelete="CASCADE"), nullable=False
    )
    idempotency_key: Mapped[str] = mapped_column(String(160), unique=True, nullable=False)
    profile_version: Mapped[str] = mapped_column(String(64), nullable=False)
    config_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    total_reads: Mapped[int] = mapped_column(Integer, nullable=False)
    accepted_reads: Mapped[int] = mapped_column(Integer, nullable=False)
    rejected_reads: Mapped[int] = mapped_column(Integer, nullable=False)
    min_length: Mapped[int | None] = mapped_column(Integer, nullable=True)
    max_length: Mapped[int | None] = mapped_column(Integer, nullable=True)
    mean_length: Mapped[float | None] = mapped_column(Float, nullable=True)
    median_length: Mapped[float | None] = mapped_column(Float, nullable=True)
    mean_q_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    median_q_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    ambiguous_base_rate: Mapped[float | None] = mapped_column(Float, nullable=True)
    length_histogram_json: Mapped[dict[str, int]] = mapped_column(
        JsonType, default=dict, nullable=False
    )
    rejection_reasons_json: Mapped[dict[str, int]] = mapped_column(
        JsonType, default=dict, nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )


class TaxonomySummary(Base):
    """Typed per-batch taxonomy classification summary (no raw read sequences)."""

    __tablename__ = "taxonomy_summaries"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    run_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("sequencing_runs.id", ondelete="CASCADE"), nullable=False
    )
    sample_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("samples.id", ondelete="CASCADE"), nullable=False
    )
    batch_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("read_batches.id", ondelete="CASCADE"), nullable=False
    )
    idempotency_key: Mapped[str] = mapped_column(String(160), unique=True, nullable=False)
    tool_name: Mapped[str] = mapped_column(String(64), nullable=False)
    tool_version: Mapped[str] = mapped_column(String(64), nullable=False)
    database_release: Mapped[str] = mapped_column(String(120), nullable=False)
    database_checksum: Mapped[str] = mapped_column(String(64), nullable=False)
    classified_reads: Mapped[int] = mapped_column(Integer, nullable=False)
    unclassified_reads: Mapped[int] = mapped_column(Integer, nullable=False)
    ambiguous_reads: Mapped[int] = mapped_column(Integer, nullable=False)
    taxa_counts_json: Mapped[list[dict[str, Any]]] = mapped_column(
        JsonType, default=list, nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )


class AmrCandidateFinding(Base):
    """Typed per-batch AMR sequence alignment finding (never phenotypic resistance)."""

    __tablename__ = "amr_candidate_findings"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    run_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("sequencing_runs.id", ondelete="CASCADE"), nullable=False
    )
    sample_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("samples.id", ondelete="CASCADE"), nullable=False
    )
    batch_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("read_batches.id", ondelete="CASCADE"), nullable=False
    )
    idempotency_key: Mapped[str] = mapped_column(String(200), unique=True, nullable=False)
    accession: Mapped[str] = mapped_column(String(120), nullable=False)
    gene_name: Mapped[str] = mapped_column(String(120), nullable=False)
    resistance_class: Mapped[str] = mapped_column(String(120), nullable=False)
    mechanism: Mapped[str] = mapped_column(String(200), nullable=False)
    evidence_state: Mapped[str] = mapped_column(String(32), nullable=False)
    evidence_level: Mapped[str] = mapped_column(String(32), default="read", nullable=False)
    host_linkage_status: Mapped[str] = mapped_column(String(32), default="unlinked", nullable=False)
    identity_pct: Mapped[float] = mapped_column(Float, nullable=False)
    aligned_coverage_pct: Mapped[float] = mapped_column(Float, nullable=False)
    alignment_length_bp: Mapped[int] = mapped_column(Integer, nullable=False)
    supporting_reads: Mapped[int] = mapped_column(Integer, nullable=False)
    mean_mapq: Mapped[float] = mapped_column(Float, nullable=False)
    ambiguity_flag: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    ambiguity_note: Mapped[str] = mapped_column(Text, default="", nullable=False)
    supporting_read_ids_json: Mapped[list[str]] = mapped_column(
        JsonType, default=list, nullable=False
    )
    database_release: Mapped[str] = mapped_column(String(120), nullable=False)
    database_checksum: Mapped[str] = mapped_column(String(64), nullable=False)
    tool_name: Mapped[str] = mapped_column(String(64), nullable=False)
    tool_version: Mapped[str] = mapped_column(String(64), nullable=False)
    checkpoint: Mapped[str] = mapped_column(String(64), nullable=False)
    alignment_artifact_uri: Mapped[str | None] = mapped_column(String(512), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )


class VariantObservation(Base):
    """Per-position variant observation with explicit callability and uncertainty."""

    __tablename__ = "variant_observations"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    run_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("sequencing_runs.id", ondelete="CASCADE"), nullable=False
    )
    sample_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("samples.id", ondelete="CASCADE"), nullable=False
    )
    batch_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("read_batches.id", ondelete="CASCADE"), nullable=True
    )
    idempotency_key: Mapped[str] = mapped_column(String(200), unique=True, nullable=False)
    reference_accession: Mapped[str] = mapped_column(String(120), nullable=False)
    reference_version: Mapped[str] = mapped_column(String(64), nullable=False)
    position: Mapped[int] = mapped_column(Integer, nullable=False)
    ref_allele: Mapped[str] = mapped_column(String(64), nullable=False)
    alt_allele: Mapped[str] = mapped_column(String(64), nullable=False)
    depth: Mapped[int] = mapped_column(Integer, nullable=False)
    ref_count: Mapped[int] = mapped_column(Integer, nullable=False)
    alt_count: Mapped[int] = mapped_column(Integer, nullable=False)
    allele_frequency: Mapped[float | None] = mapped_column(Float, nullable=True)
    mean_base_quality: Mapped[float | None] = mapped_column(Float, nullable=True)
    mean_mapping_quality: Mapped[float | None] = mapped_column(Float, nullable=True)
    forward_alt_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    reverse_alt_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    read_ids_json: Mapped[list[str]] = mapped_column(JsonType, default=list, nullable=False)
    phasing_linkage_json: Mapped[dict[str, Any]] = mapped_column(
        JsonType, default=dict, nullable=False
    )
    callability_status: Mapped[str] = mapped_column(String(32), nullable=False)
    filter_status: Mapped[str] = mapped_column(String(32), nullable=False)
    uncertainty_note: Mapped[str] = mapped_column(Text, default="", nullable=False)
    tool_name: Mapped[str] = mapped_column(String(64), nullable=False)
    tool_version: Mapped[str] = mapped_column(String(64), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )


class StrainRefinementResult(Base):
    """Offline/periodic assembly-based strain reconstruction output (e.g. metaFlye + Strainy)."""

    __tablename__ = "strain_refinement_results"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    run_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("sequencing_runs.id", ondelete="CASCADE"), nullable=False
    )
    sample_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("samples.id", ondelete="CASCADE"), nullable=False
    )
    idempotency_key: Mapped[str] = mapped_column(String(200), unique=True, nullable=False)
    tool_name: Mapped[str] = mapped_column(String(64), nullable=False)
    tool_version: Mapped[str] = mapped_column(String(64), nullable=False)
    assembly_artifact_uri: Mapped[str] = mapped_column(String(512), nullable=False)
    assembly_checksum: Mapped[str] = mapped_column(String(64), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False)
    haplotype_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    strains_json: Mapped[list[dict[str, Any]]] = mapped_column(
        JsonType, default=list, nullable=False
    )
    caveats_json: Mapped[dict[str, Any]] = mapped_column(JsonType, default=dict, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )
