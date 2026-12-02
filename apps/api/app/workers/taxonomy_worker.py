import os
import uuid
from datetime import UTC, datetime
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.adapters.taxonomy import TaxonomyAdapter
from app.core.config import settings
from app.models.entities import PipelineExecution, ReadBatch, SequencingRun, TaxonomySummary
from app.services.events import emit_run_event
from app.services.replay import BATCH_STREAM
from app.workers.stream_queue import StreamMessage, StreamQueue

TAXONOMY_GROUP = "taxonomy-workers"


def build_taxonomy_idempotency_key(
    run_id: uuid.UUID, batch_checksum: str, tool_name: str, db_checksum: str
) -> str:
    return f"{run_id}:{batch_checksum}:taxonomy:{tool_name}:{db_checksum[:12]}"


def process_taxonomy_message(
    db: Session,
    queue: StreamQueue,
    msg: StreamMessage,
    adapter: TaxonomyAdapter,
    *,
    stream: str = BATCH_STREAM,
    group: str = TAXONOMY_GROUP,
) -> bool:
    """Run taxonomy adapter on a batch, persist provenance & summary, then ACK."""
    batch_id = uuid.UUID(msg.fields["batch_id"])
    batch = db.get(ReadBatch, batch_id)
    if batch is None:
        queue.ack(stream, group, msg.message_id)
        return False

    run = db.get(SequencingRun, batch.run_id)
    if run is None:
        queue.ack(stream, group, msg.message_id)
        return False

    art_root = os.path.realpath(str(settings.artifact_root))
    batch_path_real = os.path.realpath(os.path.join(art_root, batch.artifact_uri))
    if not batch_path_real.startswith(art_root + os.sep) or not os.path.isfile(batch_path_real):
        queue.ack(stream, group, msg.message_id)
        return False

    work_dir = Path(art_root) / str(run.id) / "taxonomy" / f"batch_{batch.ordinal:04d}"
    result = adapter.classify_batch(Path(batch_path_real), work_dir)
    idem_key = build_taxonomy_idempotency_key(
        run.id, batch.batch_checksum, result.tool_name, result.database_checksum
    )

    existing = db.scalar(select(TaxonomySummary).where(TaxonomySummary.idempotency_key == idem_key))
    if existing is not None:
        queue.ack(stream, group, msg.message_id)
        return False

    work_dir.mkdir(parents=True, exist_ok=True)
    stdout_path = work_dir / "stdout.log"
    stderr_path = work_dir / "stderr.log"
    stdout_path.write_text(result.stdout, encoding="utf-8")
    stderr_path.write_text(result.stderr, encoding="utf-8")

    exec_status = "completed" if result.status == "completed" else "failed"
    execution = PipelineExecution(
        run_id=run.id,
        batch_id=batch.id,
        stage_name="taxonomy",
        pipeline_version="0.1.0",
        config_hash=result.database_checksum[:16],
        tool_name=result.tool_name,
        tool_version=result.tool_version,
        reference_name=result.database_release,
        reference_version=result.database_release,
        reference_checksum=result.database_checksum,
        status=exec_status,
        exit_code=0 if result.status == "completed" else 1,
        finished_at=datetime.now(UTC),
        duration_ms=result.elapsed_ms,
        input_manifest_json={"batch_checksum": batch.batch_checksum},
        parameters_json={"reason": result.reason, "adapter_status": result.status},
        stdout_artifact_uri=str(stdout_path.relative_to(art_root)),
        stderr_artifact_uri=str(stderr_path.relative_to(art_root)),
    )
    db.add(execution)

    if result.status == "completed":
        summary = TaxonomySummary(
            run_id=run.id,
            sample_id=run.sample_id,
            batch_id=batch.id,
            idempotency_key=idem_key,
            tool_name=result.tool_name,
            tool_version=result.tool_version,
            database_release=result.database_release,
            database_checksum=result.database_checksum,
            classified_reads=result.classified_reads,
            unclassified_reads=result.unclassified_reads,
            ambiguous_reads=result.ambiguous_reads,
            taxa_counts_json=[
                {
                    "taxon_id": t.taxon_id,
                    "taxon_name": t.taxon_name,
                    "supported_rank": t.supported_rank,
                    "read_count": t.read_count,
                    "ambiguity_note": t.ambiguity_note,
                }
                for t in result.taxa
            ],
        )
        db.add(summary)

    db.commit()
    emit_run_event(
        db,
        run_id=run.id,
        sample_id=run.sample_id,
        batch_id=batch.id,
        event_type="stage.completed" if result.status == "completed" else "stage.failed",
        source_mode=run.source_mode,  # type: ignore[arg-type]
        payload={
            "stage": "taxonomy",
            "status": result.status,
            "reason": result.reason,
            "classified_reads": result.classified_reads,
            "unclassified_reads": result.unclassified_reads,
        },
    )
    queue.ack(stream, group, msg.message_id)
    return result.status == "completed"
