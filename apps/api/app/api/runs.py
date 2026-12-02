import asyncio
import shutil
import uuid
from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, Header, Query, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from sse_starlette.sse import EventSourceResponse, ServerSentEvent

from app.adapters.amr import Minimap2AmrAdapter
from app.adapters.strain import MetaFlyeAssemblyBoundary, StrainyAdapter
from app.adapters.taxonomy import Kraken2Adapter
from app.core.config import settings
from app.core.errors import ApiError
from app.db.session import get_db
from app.models.entities import (
    Alert,
    AmrCandidateFinding,
    BenchmarkResult,
    EvidenceItem,
    Experiment,
    InputArtifact,
    QcSummary,
    ReadBatch,
    Sample,
    SequencingRun,
    StrainRefinementResult,
    TaxonomySummary,
    VariantObservation,
)
from app.schemas.contracts import (
    AlertAcknowledgeRequest,
    AlertRead,
    ArtifactRead,
    ArtifactRegisterRequest,
    BatchRead,
    BenchmarkResultRead,
    EvidenceItemRead,
    ExperimentCreate,
    ExperimentRead,
    ReplayRequest,
    RunCreate,
    RunManifestRead,
    RunQcSummaryRead,
    RunRead,
    SampleAmrFindingsRead,
    SampleStrainEstimatesRead,
    SampleTaxonomyRead,
    SampleVariantsRead,
    StrainRefinementResultRead,
    ToolHealthRead,
    VariantObservationRead,
)
from app.schemas.research import SampleRead
from app.services.artifacts import register_local_artifact
from app.services.events import emit_run_event, list_events_after, to_event_envelope
from app.services.evidence_policy import (
    EvidencePolicy,
    acknowledge_alert_service,
    aggregate_run_amr_evidence,
)
from app.services.replay import replay_run_batches

router = APIRouter(prefix="/api/v1", tags=["api"])
DbSession = Annotated[Session, Depends(get_db)]


def _get_run_or_404(db: Session, run_id: uuid.UUID) -> SequencingRun:
    run = db.get(SequencingRun, run_id)
    if run is None:
        raise ApiError("RUN_NOT_FOUND", f"Run {run_id} not found.", status.HTTP_404_NOT_FOUND)
    return run


def _get_sample_or_404(db: Session, sample_id: uuid.UUID) -> Sample:
    sample = db.get(Sample, sample_id)
    if sample is None:
        raise ApiError(
            "SAMPLE_NOT_FOUND", f"Sample {sample_id} not found.", status.HTTP_404_NOT_FOUND
        )
    return sample


@router.get("/samples/{sample_id}", response_model=SampleRead)
def get_sample(sample_id: uuid.UUID, db: DbSession) -> SampleRead:
    return SampleRead.model_validate(_get_sample_or_404(db, sample_id))


@router.post("/artifacts", response_model=ArtifactRead, status_code=status.HTTP_201_CREATED)
def register_artifact(payload: ArtifactRegisterRequest, db: DbSession) -> ArtifactRead:
    artifact = register_local_artifact(
        db=db,
        data_root=settings.data_root,
        relative_path=payload.relative_path,
        fmt=payload.format,
        max_upload_mb=settings.max_upload_mb,
    )
    return ArtifactRead.model_validate(artifact)


@router.get("/artifacts/{artifact_id}", response_model=ArtifactRead)
def get_artifact(artifact_id: uuid.UUID, db: DbSession) -> ArtifactRead:
    artifact = db.get(InputArtifact, artifact_id)
    if artifact is None:
        raise ApiError(
            "ARTIFACT_NOT_FOUND", f"Artifact {artifact_id} not found.", status.HTTP_404_NOT_FOUND
        )
    return ArtifactRead.model_validate(artifact)


@router.get("/runs", response_model=list[RunRead])
def list_runs(db: DbSession) -> list[RunRead]:
    runs = list(db.scalars(select(SequencingRun).order_by(SequencingRun.run_code.asc())))
    return [RunRead.model_validate(r) for r in runs]


@router.post("/runs", response_model=RunRead, status_code=status.HTTP_201_CREATED)
def create_run(payload: RunCreate, db: DbSession) -> RunRead:
    sample = _get_sample_or_404(db, payload.sample_id)

    artifact: InputArtifact | None = None
    if payload.input_artifact_id is not None:
        artifact = db.get(InputArtifact, payload.input_artifact_id)
        if artifact is None:
            raise ApiError(
                "ARTIFACT_NOT_FOUND",
                f"Input artifact {payload.input_artifact_id} not found.",
                status.HTTP_404_NOT_FOUND,
            )

    run = SequencingRun(
        sample_id=sample.id,
        run_code=payload.run_code,
        source_mode=payload.source_mode,
        input_format=payload.input_format,
        status="queued",
        pipeline_profile_id=payload.pipeline_profile,
        source_metadata_json={"sample_code": sample.sample_code},
    )
    db.add(run)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ApiError(
            "RUN_CONFLICT",
            f"Run '{payload.run_code}' already exists for sample {sample.id}.",
            status.HTTP_409_CONFLICT,
        ) from exc
    db.refresh(run)

    if artifact is not None:
        artifact.run_id = run.id
        db.commit()

    emit_run_event(
        db,
        run_id=run.id,
        sample_id=sample.id,
        event_type="run.created",
        source_mode=payload.source_mode,
        payload={"status": run.status, "pipeline_profile": run.pipeline_profile_id},
    )
    return RunRead.model_validate(run)


@router.get("/runs/{run_id}", response_model=RunRead)
def get_run(run_id: uuid.UUID, db: DbSession) -> RunRead:
    return RunRead.model_validate(_get_run_or_404(db, run_id))


@router.post("/runs/{run_id}/replay", response_model=RunRead)
def start_replay(run_id: uuid.UUID, payload: ReplayRequest, db: DbSession) -> RunRead:
    run = _get_run_or_404(db, run_id)
    run.source_mode = "simulated_replay"
    run.status = "running"
    run.started_at = run.started_at or datetime.now(UTC)
    run.replay_speed_factor = payload.replay_speed_factor
    run.source_metadata_json = {**run.source_metadata_json, "replay": payload.model_dump()}
    db.commit()
    db.refresh(run)

    emit_run_event(
        db,
        run_id=run.id,
        sample_id=run.sample_id,
        event_type="run.replay_started",
        source_mode="simulated_replay",
        payload={"status": run.status, "replay_speed_factor": payload.replay_speed_factor},
    )

    artifact = db.scalar(select(InputArtifact).where(InputArtifact.run_id == run.id))
    if artifact is not None:
        replay_run_batches(
            db,
            run,
            artifact,
            batch_size_reads=payload.batch_size_reads,
            replay_speed_factor=payload.replay_speed_factor,
            start_read_index=payload.start_read_index,
            end_read_index=payload.end_read_index,
        )

    return RunRead.model_validate(run)


@router.post("/runs/{run_id}/cancel", response_model=RunRead)
def cancel_run(run_id: uuid.UUID, db: DbSession) -> RunRead:
    run = _get_run_or_404(db, run_id)
    run.status = "cancelled"
    run.ended_at = datetime.now(UTC)
    db.commit()
    db.refresh(run)

    emit_run_event(
        db,
        run_id=run.id,
        sample_id=run.sample_id,
        event_type="run.cancelled",
        source_mode=run.source_mode,  # type: ignore[arg-type]
        payload={"status": run.status},
    )
    return RunRead.model_validate(run)


@router.get("/runs/{run_id}/batches", response_model=list[BatchRead])
def list_run_batches(run_id: uuid.UUID, db: DbSession) -> list[BatchRead]:
    _get_run_or_404(db, run_id)
    stmt = select(ReadBatch).where(ReadBatch.run_id == run_id).order_by(ReadBatch.ordinal.asc())
    return [BatchRead.model_validate(b) for b in db.scalars(stmt)]


@router.get("/runs/{run_id}/manifest", response_model=RunManifestRead)
def get_run_manifest(run_id: uuid.UUID, db: DbSession) -> RunManifestRead:
    run = _get_run_or_404(db, run_id)
    artifacts = list(db.scalars(select(InputArtifact).where(InputArtifact.run_id == run.id)))
    return RunManifestRead(
        run_id=run.id,
        run_code=run.run_code,
        sample_id=run.sample_id,
        source_mode=run.source_mode,
        pipeline_profile=run.pipeline_profile_id,
        artifacts=[ArtifactRead.model_validate(a) for a in artifacts],
        replay_settings=run.source_metadata_json.get("replay", {}),
    )


@router.get("/runs/{run_id}/events")
async def stream_run_events(
    run_id: uuid.UUID,
    db: DbSession,
    last_event_id: Annotated[str | None, Header(alias="Last-Event-ID")] = None,
    after_sequence: int | None = Query(default=None, ge=0),
    once: bool = Query(default=False),
) -> EventSourceResponse:
    """SSE endpoint delivering persisted outbox events with cursor replay and heartbeats."""
    _get_run_or_404(db, run_id)

    cursor = 0
    if after_sequence is not None:
        cursor = after_sequence
    elif last_event_id is not None and last_event_id.isdigit():
        cursor = int(last_event_id)

    async def event_generator():
        nonlocal cursor
        events = list_events_after(db, run_id, cursor)
        for ev in events:
            cursor = ev.sequence
            envelope = to_event_envelope(ev)
            yield ServerSentEvent(
                id=str(ev.sequence),
                event=ev.event_type,
                data=envelope.model_dump_json(),
            )
        yield ServerSentEvent(comment="heartbeat")

        if once:
            return

        for _ in range(3):
            await asyncio.sleep(5)
            new_events = list_events_after(db, run_id, cursor)
            for ev in new_events:
                cursor = ev.sequence
                envelope = to_event_envelope(ev)
                yield ServerSentEvent(
                    id=str(ev.sequence),
                    event=ev.event_type,
                    data=envelope.model_dump_json(),
                )
            yield ServerSentEvent(comment="heartbeat")

    return EventSourceResponse(event_generator())


@router.get("/runs/{run_id}/qc", response_model=RunQcSummaryRead)
def get_run_qc(run_id: uuid.UUID, db: DbSession) -> RunQcSummaryRead:
    _get_run_or_404(db, run_id)
    rows = list(db.scalars(select(QcSummary).where(QcSummary.run_id == run_id)))
    if not rows:
        return RunQcSummaryRead(
            run_id=run_id,
            status="not_configured",
            batches_evaluated=0,
            profile_version=None,
            config_hash=None,
            total_reads=0,
            accepted_reads=0,
            rejected_reads=0,
            min_length=None,
            max_length=None,
            mean_q_score=None,
            ambiguous_base_rate=None,
            rejection_reasons={},
        )

    total = sum(r.total_reads for r in rows)
    accepted = sum(r.accepted_reads for r in rows)
    rejected = sum(r.rejected_reads for r in rows)
    mins = [r.min_length for r in rows if r.min_length is not None]
    maxs = [r.max_length for r in rows if r.max_length is not None]
    q_vals = [r.mean_q_score for r in rows if r.mean_q_score is not None]
    ambig_vals = [r.ambiguous_base_rate for r in rows if r.ambiguous_base_rate is not None]
    reasons: dict[str, int] = {}
    for r in rows:
        for k, v in r.rejection_reasons_json.items():
            reasons[k] = reasons.get(k, 0) + v

    return RunQcSummaryRead(
        run_id=run_id,
        status="available",
        batches_evaluated=len(rows),
        profile_version=rows[-1].profile_version,
        config_hash=rows[-1].config_hash,
        total_reads=total,
        accepted_reads=accepted,
        rejected_reads=rejected,
        min_length=min(mins) if mins else None,
        max_length=max(maxs) if maxs else None,
        mean_q_score=round(sum(q_vals) / len(q_vals), 2) if q_vals else None,
        ambiguous_base_rate=round(sum(ambig_vals) / len(ambig_vals), 6) if ambig_vals else None,
        rejection_reasons=reasons,
    )


@router.get("/samples/{sample_id}/taxonomy", response_model=SampleTaxonomyRead)
def get_sample_taxonomy(sample_id: uuid.UUID, db: DbSession) -> SampleTaxonomyRead:
    _get_sample_or_404(db, sample_id)
    rows = list(db.scalars(select(TaxonomySummary).where(TaxonomySummary.sample_id == sample_id)))
    if not rows:
        status_check, _ver, reason = Kraken2Adapter().check_availability()
        mapped: str = "tool_unavailable" if status_check == "tool_unavailable" else "not_configured"
        return SampleTaxonomyRead(
            sample_id=sample_id,
            status=mapped,  # type: ignore[arg-type]
            reason=reason,
        )

    merged: dict[tuple[str, str], dict] = {}
    for r in rows:
        for t in r.taxa_counts_json:
            key = (str(t["taxon_id"]), str(t["supported_rank"]))
            if key not in merged:
                merged[key] = dict(t)
            else:
                merged[key]["read_count"] += int(t["read_count"])

    return SampleTaxonomyRead(
        sample_id=sample_id,
        status="available",
        reason="Aggregated from completed taxonomy batches",
        tool_name=rows[-1].tool_name,
        tool_version=rows[-1].tool_version,
        database_release=rows[-1].database_release,
        classified_reads=sum(r.classified_reads for r in rows),
        unclassified_reads=sum(r.unclassified_reads for r in rows),
        ambiguous_reads=sum(r.ambiguous_reads for r in rows),
        taxa=list(merged.values()),
    )


@router.get("/references/tools", response_model=list[ToolHealthRead])
def list_reference_tools() -> list[ToolHealthRead]:
    k2_status, k2_ver, k2_reason = Kraken2Adapter().check_availability()
    k2_mapped = (
        "available"
        if k2_status == "completed"
        else ("tool_unavailable" if k2_status == "tool_unavailable" else "not_configured")
    )
    mm2_exe = shutil.which("minimap2")
    flye_status, flye_ver, flye_reason = MetaFlyeAssemblyBoundary().check_availability()
    strainy_status, strainy_ver, strainy_reason = StrainyAdapter().check_availability()
    return [
        ToolHealthRead(
            name="fastq-replay-adapter",
            kind="tool",
            version="0.1.0",
            status="available",
            detail="Built-in bounded FASTQ/gzip parser",
        ),
        ToolHealthRead(
            name="kraken2",
            kind="tool",
            version=k2_ver,
            status=k2_mapped,  # type: ignore[arg-type]
            detail=k2_reason,
        ),
        ToolHealthRead(
            name="minimap2",
            kind="tool",
            version="installed" if mm2_exe else "not installed",
            status="available" if mm2_exe else "tool_unavailable",
            detail="Long-read aligner for AMR candidate evidence",
        ),
        ToolHealthRead(
            name="flye",
            kind="tool",
            version=flye_ver,
            status=flye_status,  # type: ignore[arg-type]
            detail=flye_reason,
        ),
        ToolHealthRead(
            name="strainy",
            kind="tool",
            version=strainy_ver,
            status=strainy_status,  # type: ignore[arg-type]
            detail=strainy_reason,
        ),
    ]


@router.get("/samples/{sample_id}/amr-findings", response_model=SampleAmrFindingsRead)
def get_sample_amr(sample_id: uuid.UUID, db: DbSession) -> SampleAmrFindingsRead:
    from app.schemas.contracts import AmrFindingItemRead

    _get_sample_or_404(db, sample_id)
    rows = list(
        db.scalars(select(AmrCandidateFinding).where(AmrCandidateFinding.sample_id == sample_id))
    )
    if not rows:
        mm2_status, _ver, reason = Minimap2AmrAdapter().check_availability()
        mapped: str = "tool_unavailable" if mm2_status == "tool_unavailable" else "not_configured"
        return SampleAmrFindingsRead(
            sample_id=sample_id,
            status=mapped,  # type: ignore[arg-type]
            reason=reason,
        )

    return SampleAmrFindingsRead(
        sample_id=sample_id,
        status="available",
        reason="Aggregated from completed AMR alignment batches",
        findings=[AmrFindingItemRead.model_validate(r) for r in rows],
    )


@router.get("/samples/{sample_id}/variants", response_model=SampleVariantsRead)
def get_sample_variants(sample_id: uuid.UUID, db: DbSession) -> SampleVariantsRead:
    _get_sample_or_404(db, sample_id)
    rows = list(
        db.scalars(
            select(VariantObservation)
            .where(VariantObservation.sample_id == sample_id)
            .order_by(VariantObservation.position.asc())
        )
    )
    if not rows:
        return SampleVariantsRead(
            sample_id=sample_id,
            status="not_configured",
            reason="No variant observations recorded for this sample yet.",
        )
    return SampleVariantsRead(
        sample_id=sample_id,
        status="available",
        reason="Per-position variant observations with explicit callability and uncertainty",
        variants=[VariantObservationRead.model_validate(r) for r in rows],
    )


@router.get("/samples/{sample_id}/strain-estimates", response_model=SampleStrainEstimatesRead)
def get_sample_strains(sample_id: uuid.UUID, db: DbSession) -> SampleStrainEstimatesRead:
    _get_sample_or_404(db, sample_id)
    rows = list(
        db.scalars(
            select(StrainRefinementResult)
            .where(StrainRefinementResult.sample_id == sample_id)
            .order_by(StrainRefinementResult.created_at.desc())
        )
    )
    if not rows:
        st_status, _ver, reason = StrainyAdapter().check_availability()
        mapped: str = "tool_unavailable" if st_status == "tool_unavailable" else "not_configured"
        return SampleStrainEstimatesRead(
            sample_id=sample_id,
            status=mapped,  # type: ignore[arg-type]
            reason=reason,
        )
    return SampleStrainEstimatesRead(
        sample_id=sample_id,
        status="available",
        reason="Offline assembly-based strain refinement results",
        estimates=[StrainRefinementResultRead.model_validate(r) for r in rows],
    )


@router.get("/alerts", response_model=list[AlertRead])
def list_alerts(db: DbSession) -> list[AlertRead]:
    return [AlertRead.model_validate(a) for a in db.scalars(select(Alert))]


@router.get("/alerts/{alert_id}", response_model=AlertRead)
def get_alert(alert_id: uuid.UUID, db: DbSession) -> AlertRead:
    alert = db.get(Alert, alert_id)
    if alert is None:
        raise ApiError("ALERT_NOT_FOUND", f"Alert {alert_id} not found.", status.HTTP_404_NOT_FOUND)
    return AlertRead.model_validate(alert)


@router.post("/alerts/{alert_id}/acknowledge", response_model=AlertRead)
def acknowledge_alert(
    alert_id: uuid.UUID, payload: AlertAcknowledgeRequest, db: DbSession
) -> AlertRead:
    alert = acknowledge_alert_service(
        db,
        alert_id=alert_id,
        status_value=payload.status,
        acknowledged_by=payload.acknowledged_by,
        note=payload.note,
    )
    if alert is None:
        raise ApiError("ALERT_NOT_FOUND", f"Alert {alert_id} not found.", status.HTTP_404_NOT_FOUND)
    return AlertRead.model_validate(alert)


@router.post("/runs/{run_id}/evaluate-evidence", response_model=list[AlertRead])
def evaluate_run_evidence(
    run_id: uuid.UUID, db: DbSession, policy: EvidencePolicy | None = None
) -> list[AlertRead]:
    if db.get(SequencingRun, run_id) is None:
        raise ApiError("RUN_NOT_FOUND", f"Run {run_id} not found.", status.HTTP_404_NOT_FOUND)
    alerts = aggregate_run_amr_evidence(db, run_id=run_id, policy=policy)
    return [AlertRead.model_validate(a) for a in alerts]


@router.get("/runs/{run_id}/evidence", response_model=list[EvidenceItemRead])
def list_run_evidence(run_id: uuid.UUID, db: DbSession) -> list[EvidenceItemRead]:
    if db.get(SequencingRun, run_id) is None:
        raise ApiError("RUN_NOT_FOUND", f"Run {run_id} not found.", status.HTTP_404_NOT_FOUND)
    items = list(
        db.scalars(
            select(EvidenceItem)
            .where(EvidenceItem.run_id == run_id)
            .order_by(EvidenceItem.created_at.asc())
        )
    )
    return [EvidenceItemRead.model_validate(item) for item in items]


@router.get("/experiments", response_model=list[ExperimentRead])
def list_experiments(db: DbSession) -> list[ExperimentRead]:
    return [ExperimentRead.model_validate(e) for e in db.scalars(select(Experiment))]


@router.post("/experiments", response_model=ExperimentRead, status_code=status.HTTP_201_CREATED)
def create_experiment(payload: ExperimentCreate, db: DbSession) -> ExperimentRead:
    exp = Experiment(**payload.model_dump())
    db.add(exp)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ApiError(
            "EXPERIMENT_CONFLICT",
            f"Experiment '{payload.name}' already exists.",
            status.HTTP_409_CONFLICT,
        ) from exc
    db.refresh(exp)
    return ExperimentRead.model_validate(exp)


@router.get("/experiments/{experiment_id}", response_model=ExperimentRead)
def get_experiment(experiment_id: uuid.UUID, db: DbSession) -> ExperimentRead:
    exp = db.get(Experiment, experiment_id)
    if exp is None:
        raise ApiError(
            "EXPERIMENT_NOT_FOUND",
            f"Experiment {experiment_id} not found.",
            status.HTTP_404_NOT_FOUND,
        )
    return ExperimentRead.model_validate(exp)


@router.get("/experiments/{experiment_id}/benchmarks", response_model=list[BenchmarkResultRead])
def list_experiment_benchmarks(
    experiment_id: uuid.UUID, db: DbSession
) -> list[BenchmarkResultRead]:
    if db.get(Experiment, experiment_id) is None:
        raise ApiError(
            "EXPERIMENT_NOT_FOUND",
            f"Experiment {experiment_id} not found.",
            status.HTTP_404_NOT_FOUND,
        )
    stmt = select(BenchmarkResult).where(BenchmarkResult.experiment_id == experiment_id)
    return [BenchmarkResultRead.model_validate(b) for b in db.scalars(stmt)]
