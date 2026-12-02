import os
import time
import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.entities import PipelineExecution, QcSummary, ReadBatch, SequencingRun
from app.services.events import emit_run_event
from app.services.fastq import FastqParseError
from app.services.qc import DEFAULT_QC_PROFILE, QcProfile, compute_batch_qc
from app.services.replay import BATCH_STREAM
from app.workers.stream_queue import StreamMessage, StreamQueue

QC_GROUP = "qc-workers"


def build_qc_idempotency_key(run_id: uuid.UUID, batch_checksum: str, profile: QcProfile) -> str:
    return f"{run_id}:{batch_checksum}:qc:{profile.profile_version}:{profile.config_hash[:12]}"


def process_qc_message(
    db: Session,
    queue: StreamQueue,
    msg: StreamMessage,
    *,
    profile: QcProfile = DEFAULT_QC_PROFILE,
    stream: str = BATCH_STREAM,
    group: str = QC_GROUP,
    simulate_crash_before_ack: bool = False,
) -> bool:
    """Consume a batch-ready message, persist QcSummary + provenance, then ACK."""
    batch_id = uuid.UUID(msg.fields["batch_id"])
    batch = db.get(ReadBatch, batch_id)
    if batch is None:
        queue.ack(stream, group, msg.message_id)
        return False

    run = db.get(SequencingRun, batch.run_id)
    if run is None:
        queue.ack(stream, group, msg.message_id)
        return False

    idem_key = build_qc_idempotency_key(run.id, batch.batch_checksum, profile)
    existing = db.scalar(select(QcSummary).where(QcSummary.idempotency_key == idem_key))
    if existing is not None:
        queue.ack(stream, group, msg.message_id)
        return False

    art_root = os.path.realpath(str(settings.artifact_root))
    batch_path_real = os.path.realpath(os.path.join(art_root, batch.artifact_uri))
    if not batch_path_real.startswith(art_root + os.sep) or not os.path.isfile(batch_path_real):
        queue.ack(stream, group, msg.message_id)
        return False

    started = time.monotonic()
    try:
        from pathlib import Path

        metrics = compute_batch_qc(Path(batch_path_real), profile)
    except FastqParseError as exc:
        duration_ms = max(1, int((time.monotonic() - started) * 1000))
        failed_exec = PipelineExecution(
            run_id=run.id,
            batch_id=batch.id,
            stage_name="qc",
            pipeline_version="0.1.0",
            config_hash=profile.config_hash,
            tool_name="streamguard-qc",
            tool_version=profile.profile_version,
            status="failed",
            exit_code=1,
            finished_at=datetime.now(UTC),
            duration_ms=duration_ms,
            input_manifest_json={"batch_checksum": batch.batch_checksum},
            parameters_json={"reason_code": exc.reason_code, "record_index": exc.record_index},
        )
        db.add(failed_exec)
        db.commit()
        emit_run_event(
            db,
            run_id=run.id,
            sample_id=run.sample_id,
            batch_id=batch.id,
            event_type="stage.failed",
            source_mode=run.source_mode,  # type: ignore[arg-type]
            payload={
                "stage": "qc",
                "status": "failed",
                "reason_code": exc.reason_code,
                "record_index": exc.record_index,
            },
        )
        queue.ack(stream, group, msg.message_id)
        return False

    duration_ms = max(1, int((time.monotonic() - started) * 1000))
    summary = QcSummary(
        run_id=run.id,
        batch_id=batch.id,
        idempotency_key=idem_key,
        profile_version=profile.profile_version,
        config_hash=profile.config_hash,
        total_reads=metrics.total_reads,
        accepted_reads=metrics.accepted_reads,
        rejected_reads=metrics.rejected_reads,
        min_length=metrics.min_length,
        max_length=metrics.max_length,
        mean_length=metrics.mean_length,
        median_length=metrics.median_length,
        mean_q_score=metrics.mean_q_score,
        median_q_score=metrics.median_q_score,
        ambiguous_base_rate=metrics.ambiguous_base_rate,
        length_histogram_json=metrics.length_histogram,
        rejection_reasons_json=metrics.rejection_reasons,
    )
    execution = PipelineExecution(
        run_id=run.id,
        batch_id=batch.id,
        stage_name="qc",
        pipeline_version="0.1.0",
        config_hash=profile.config_hash,
        tool_name="streamguard-qc",
        tool_version=profile.profile_version,
        status="completed",
        exit_code=0,
        finished_at=datetime.now(UTC),
        duration_ms=duration_ms,
        input_manifest_json={
            "batch_checksum": batch.batch_checksum,
            "read_count": batch.read_count,
        },
        parameters_json={
            "min_length_bp": profile.min_length_bp,
            "min_mean_q": profile.min_mean_q,
            "max_ambiguous_rate": profile.max_ambiguous_rate,
        },
    )
    db.add(summary)
    db.add(execution)
    db.commit()

    emit_run_event(
        db,
        run_id=run.id,
        sample_id=run.sample_id,
        batch_id=batch.id,
        event_type="stage.completed",
        source_mode=run.source_mode,  # type: ignore[arg-type]
        payload={
            "stage": "qc",
            "status": "completed",
            "total_reads": metrics.total_reads,
            "accepted_reads": metrics.accepted_reads,
            "rejected_reads": metrics.rejected_reads,
            "profile_version": profile.profile_version,
        },
    )

    if simulate_crash_before_ack:
        raise RuntimeError("Simulated QC worker crash before XACK")

    queue.ack(stream, group, msg.message_id)
    return True
