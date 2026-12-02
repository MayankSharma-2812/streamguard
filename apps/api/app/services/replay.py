import time
import uuid
from collections.abc import Callable
from datetime import UTC, datetime

from fastapi import status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.errors import ApiError
from app.models.entities import InputArtifact, PipelineExecution, ReadBatch, SequencingRun
from app.services.artifacts import resolve_safe_data_path
from app.services.events import emit_run_event
from app.services.fastq import FastqParseError, iter_fastq_batches
from app.workers.stream_queue import StreamMessage, StreamQueue

BATCH_STREAM = "streamguard:batches"
BATCH_GROUP = "ingest-workers"


def replay_run_batches(
    db: Session,
    run: SequencingRun,
    artifact: InputArtifact,
    *,
    batch_size_reads: int = 250,
    replay_speed_factor: int = 5,
    start_read_index: int = 0,
    end_read_index: int | None = None,
    queue: StreamQueue | None = None,
    sleep_fn: Callable[[float], None] | None = None,
) -> list[ReadBatch]:
    """Deterministically chunk a FASTQ artifact into immutable batches and publish to stream."""
    source_path = resolve_safe_data_path(settings.data_root, artifact.storage_uri)
    run_artifact_dir = settings.artifact_root.resolve() / str(run.id)
    run_artifact_dir.mkdir(parents=True, exist_ok=True)

    if queue is not None:
        queue.ensure_group(BATCH_STREAM, BATCH_GROUP)

    created_batches: list[ReadBatch] = []
    try:
        for summary in iter_fastq_batches(
            source_path,
            batch_size_reads=batch_size_reads,
            start_read_index=start_read_index,
            end_read_index=end_read_index,
        ):
            db.refresh(run)
            if run.status == "cancelled":
                break

            existing = db.scalar(
                select(ReadBatch).where(
                    ReadBatch.run_id == run.id,
                    ReadBatch.ordinal == summary.ordinal,
                )
            )
            if existing is not None:
                if existing.batch_checksum != summary.batch_checksum:
                    raise ApiError(
                        "BATCH_CHECKSUM_MISMATCH",
                        f"Batch {summary.ordinal} checksum mismatch on replay.",
                        status.HTTP_409_CONFLICT,
                    )
                created_batches.append(existing)
                continue

            batch_file = run_artifact_dir / f"batch_{summary.ordinal:04d}.fastq"
            batch_file.write_bytes(summary.raw_bytes)
            rel_uri = f"{run.id}/{batch_file.name}"

            batch = ReadBatch(
                run_id=run.id,
                ordinal=summary.ordinal,
                batch_checksum=summary.batch_checksum,
                read_count=summary.read_count,
                first_read_index=summary.first_read_index,
                last_read_index=summary.last_read_index,
                artifact_uri=rel_uri,
                status="queued",
            )
            db.add(batch)
            db.commit()
            db.refresh(batch)
            created_batches.append(batch)

            emit_run_event(
                db,
                run_id=run.id,
                sample_id=run.sample_id,
                batch_id=batch.id,
                event_type="batch.ready",
                source_mode="simulated_replay",
                payload={
                    "ordinal": batch.ordinal,
                    "read_count": batch.read_count,
                    "duplicate_read_ids": list(summary.duplicate_read_ids),
                    "batch_checksum": batch.batch_checksum,
                },
            )

            if queue is not None:
                queue.publish(
                    BATCH_STREAM,
                    {
                        "run_id": str(run.id),
                        "batch_id": str(batch.id),
                        "ordinal": str(batch.ordinal),
                        "batch_checksum": batch.batch_checksum,
                    },
                )

            if sleep_fn is not None and replay_speed_factor > 0:
                sleep_fn(0.01 / replay_speed_factor)
    except FastqParseError as exc:
        raise ApiError(
            exc.reason_code,
            exc.message,
            status.HTTP_400_BAD_REQUEST,
            {"record_index": exc.record_index},
        ) from exc

    return created_batches


def process_batch_message(
    db: Session,
    queue: StreamQueue,
    msg: StreamMessage,
    *,
    stream: str = BATCH_STREAM,
    group: str = BATCH_GROUP,
    simulate_crash_before_ack: bool = False,
) -> bool:
    """Idempotently process a batch message and acknowledge only after durable DB commit."""
    batch_id = uuid.UUID(msg.fields["batch_id"])
    batch = db.get(ReadBatch, batch_id)
    if batch is None:
        queue.ack(stream, group, msg.message_id)
        return False

    if batch.status == "completed":
        queue.ack(stream, group, msg.message_id)
        return False

    run = db.get(SequencingRun, batch.run_id)
    if run is None:
        queue.ack(stream, group, msg.message_id)
        return False

    execution = PipelineExecution(
        run_id=run.id,
        batch_id=batch.id,
        stage_name="ingest",
        pipeline_version="0.1.0",
        config_hash=batch.batch_checksum[:16],
        tool_name="streamguard-fastq-batcher",
        tool_version="0.1.0",
        status="completed",
        exit_code=0,
        finished_at=datetime.now(UTC),
        duration_ms=1,
        input_manifest_json={
            "batch_checksum": batch.batch_checksum,
            "read_count": batch.read_count,
        },
        parameters_json={},
    )
    db.add(execution)
    batch.status = "completed"
    batch.processed_at = datetime.now(UTC)
    db.commit()

    emit_run_event(
        db,
        run_id=run.id,
        sample_id=run.sample_id,
        batch_id=batch.id,
        event_type="batch.completed",
        source_mode="simulated_replay",
        payload={"stage": "ingest", "status": "completed", "read_count": batch.read_count},
    )

    if simulate_crash_before_ack:
        raise RuntimeError("Simulated worker crash before XACK")

    queue.ack(stream, group, msg.message_id)
    return True


def recover_and_process_pending(
    db: Session,
    queue: StreamQueue,
    consumer: str,
    *,
    stream: str = BATCH_STREAM,
    group: str = BATCH_GROUP,
) -> int:
    """Claim pending messages from crashed consumers and process them idempotently."""
    claimed = queue.claim_pending(stream, group, consumer, min_idle_ms=0, count=50)
    processed = 0
    for msg in claimed:
        if process_batch_message(db, queue, msg, stream=stream, group=group):
            processed += 1
    return processed


def default_sleep(seconds: float) -> None:
    time.sleep(seconds)
