import uuid
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.entities import RunEvent
from app.schemas.contracts import EventEnvelope, SourceMode


def emit_run_event(
    db: Session,
    *,
    run_id: uuid.UUID,
    event_type: str,
    source_mode: SourceMode,
    sample_id: uuid.UUID | None = None,
    batch_id: uuid.UUID | None = None,
    payload: dict[str, Any] | None = None,
) -> RunEvent:
    """Persist a run event into the outbox with a monotonic per-run sequence."""
    current_max = db.scalar(select(func.max(RunEvent.sequence)).where(RunEvent.run_id == run_id))
    next_seq = 1 if current_max is None else int(current_max) + 1

    event = RunEvent(
        run_id=run_id,
        sample_id=sample_id,
        batch_id=batch_id,
        sequence=next_seq,
        event_type=event_type,
        source_mode=source_mode,
        payload_json=payload or {},
        schema_version="1.0",
    )
    db.add(event)
    db.commit()
    db.refresh(event)
    return event


def list_events_after(db: Session, run_id: uuid.UUID, after_sequence: int) -> list[RunEvent]:
    stmt = (
        select(RunEvent)
        .where(RunEvent.run_id == run_id, RunEvent.sequence > after_sequence)
        .order_by(RunEvent.sequence.asc())
    )
    return list(db.scalars(stmt))


def to_event_envelope(ev: RunEvent) -> EventEnvelope:
    return EventEnvelope(
        event_id=str(ev.id),
        event_type=ev.event_type,
        occurred_at=ev.occurred_at.isoformat(),
        run_id=str(ev.run_id),
        sample_id=str(ev.sample_id) if ev.sample_id else None,
        batch_id=str(ev.batch_id) if ev.batch_id else None,
        sequence=ev.sequence,
        source_mode=ev.source_mode,  # type: ignore[arg-type]
        payload=ev.payload_json,
        schema_version=ev.schema_version,
    )
