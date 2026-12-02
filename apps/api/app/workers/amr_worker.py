import os
import uuid
from datetime import UTC, datetime
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.adapters.amr import AmrAlignmentAdapter
from app.core.config import settings
from app.models.entities import AmrCandidateFinding, PipelineExecution, ReadBatch, SequencingRun
from app.services.events import emit_run_event
from app.services.replay import BATCH_STREAM
from app.workers.stream_queue import StreamMessage, StreamQueue

AMR_GROUP = "amr-workers"


def build_amr_idempotency_key(
    run_id: uuid.UUID, batch_checksum: str, accession: str, db_checksum: str
) -> str:
    return f"{run_id}:{batch_checksum}:amr:{accession}:{db_checksum[:12]}"


def process_amr_message(
    db: Session,
    queue: StreamQueue,
    msg: StreamMessage,
    adapter: AmrAlignmentAdapter,
    *,
    stream: str = BATCH_STREAM,
    group: str = AMR_GROUP,
) -> bool:
    """Run long-read AMR alignment adapter on a batch, save PAF artifact, and persist findings."""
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

    work_dir = Path(art_root) / str(run.id) / "amr" / f"batch_{batch.ordinal:04d}"
    result = adapter.align_batch(Path(batch_path_real), work_dir)

    work_dir.mkdir(parents=True, exist_ok=True)
    paf_path = work_dir / "alignments.paf"
    paf_path.write_text(result.paf_output, encoding="utf-8")
    paf_rel = str(paf_path.relative_to(art_root))

    execution = PipelineExecution(
        run_id=run.id,
        batch_id=batch.id,
        stage_name="amr",
        pipeline_version="0.1.0",
        config_hash=result.database_checksum[:16],
        tool_name=result.tool_name,
        tool_version=result.tool_version,
        reference_name=result.database_release,
        reference_version=result.database_release,
        reference_checksum=result.database_checksum,
        status="completed" if result.status == "completed" else "failed",
        exit_code=0 if result.status == "completed" else 1,
        finished_at=datetime.now(UTC),
        duration_ms=result.elapsed_ms,
        input_manifest_json={"batch_checksum": batch.batch_checksum},
        parameters_json={"adapter_status": result.status, "reason": result.reason},
        result_artifact_uri=paf_rel,
    )
    db.add(execution)

    inserted = 0
    if result.status == "completed":
        for f in result.findings:
            idem = build_amr_idempotency_key(
                run.id, batch.batch_checksum, f.accession, result.database_checksum
            )
            if (
                db.scalar(
                    select(AmrCandidateFinding).where(AmrCandidateFinding.idempotency_key == idem)
                )
                is not None
            ):
                continue
            row = AmrCandidateFinding(
                run_id=run.id,
                sample_id=run.sample_id,
                batch_id=batch.id,
                idempotency_key=idem,
                accession=f.accession,
                gene_name=f.gene_name,
                resistance_class=f.resistance_class,
                mechanism=f.mechanism,
                evidence_state=f.evidence_state,
                evidence_level=f.evidence_level,
                host_linkage_status=f.host_linkage_status,
                identity_pct=f.identity_pct,
                aligned_coverage_pct=f.aligned_coverage_pct,
                alignment_length_bp=f.alignment_length_bp,
                supporting_reads=f.supporting_reads,
                mean_mapq=f.mean_mapq,
                ambiguity_flag=1 if f.ambiguity_flag else 0,
                ambiguity_note=f.ambiguity_note,
                supporting_read_ids_json=list(f.supporting_read_ids),
                database_release=result.database_release,
                database_checksum=result.database_checksum,
                tool_name=result.tool_name,
                tool_version=result.tool_version,
                checkpoint=f"b_{batch.ordinal:04d}",
                alignment_artifact_uri=paf_rel,
            )
            db.add(row)
            inserted += 1

    db.commit()
    emit_run_event(
        db,
        run_id=run.id,
        sample_id=run.sample_id,
        batch_id=batch.id,
        event_type="stage.completed" if result.status == "completed" else "stage.failed",
        source_mode=run.source_mode,  # type: ignore[arg-type]
        payload={
            "stage": "amr",
            "status": result.status,
            "findings_count": len(result.findings),
            "inserted_count": inserted,
        },
    )
    queue.ack(stream, group, msg.message_id)
    return result.status == "completed"
