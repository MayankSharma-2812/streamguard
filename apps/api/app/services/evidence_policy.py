import hashlib
import json
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any, Literal

from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.entities import (
    Alert,
    AmrCandidateFinding,
    EvidenceItem,
    QcSummary,
    SequencingRun,
)
from app.schemas.contracts import SourceMode
from app.services.events import emit_run_event

EvidenceState = Literal["observed", "candidate", "supported", "validated"]
OperationalSeverity = Literal["info", "low", "medium", "high"]


class EvidencePolicy(BaseModel):
    """Configurable, versioned evidence aggregation policy.

    Default thresholds are screening-only heuristics and are NOT clinically or
    epidemiologically validated unless `is_validated_protocol` and
    `validated_protocol_id` are explicitly provided.
    """

    policy_version: str = "screening-v1-unvalidated"
    screening_only: bool = True
    is_validated_protocol: bool = False
    validated_protocol_id: str | None = None

    candidate_min_reads: int = Field(default=2, ge=1)
    candidate_min_identity_pct: float = Field(default=85.0, ge=0.0, le=100.0)
    candidate_min_coverage_pct: float = Field(default=50.0, ge=0.0, le=100.0)
    candidate_min_mean_q: float = Field(default=10.0, ge=0.0)

    supported_min_reads: int = Field(default=5, ge=1)
    supported_min_batches: int = Field(default=2, ge=1)
    supported_min_identity_pct: float = Field(default=92.0, ge=0.0, le=100.0)
    supported_min_coverage_pct: float = Field(default=75.0, ge=0.0, le=100.0)
    supported_max_ambiguity_flag: int = Field(default=0, ge=0)
    supported_require_qc_pass: bool = True

    def config_hash(self) -> str:
        payload = json.dumps(self.model_dump(mode="json"), sort_keys=True, separators=(",", ":"))
        return hashlib.sha256(payload.encode("utf-8")).hexdigest()[:16]


@dataclass(frozen=True)
class AmrEvidenceEvaluation:
    evidence_state: EvidenceState
    operational_severity: OperationalSeverity
    total_distinct_reads: int
    batch_count: int
    max_identity_pct: float
    max_coverage_pct: float
    max_alignment_length_bp: int
    mean_mapq: float
    missing_evidence: list[str]
    contradictory_evidence: list[str]
    host_linkage_status: str
    phenotype_claim: str
    summary: str


def evaluate_amr_evidence(
    findings: list[AmrCandidateFinding],
    qc_by_batch: dict[uuid.UUID, QcSummary],
    policy: EvidencePolicy,
    *,
    confirmatory_passed: bool = False,
    confirmatory_failed: bool = False,
    host_linkage_evidence: str | None = None,
) -> AmrEvidenceEvaluation:
    """Evaluate cumulative AMR candidate findings under an explicit EvidencePolicy."""
    distinct_reads: set[str] = set()
    batch_ids: set[uuid.UUID] = set()
    for f in findings:
        batch_ids.add(f.batch_id)
        for rid in f.supporting_read_ids_json:
            distinct_reads.add(str(rid))

    total_reads = len(distinct_reads)
    batch_count = len(batch_ids)
    max_identity = max(f.identity_pct for f in findings)
    max_coverage = max(f.aligned_coverage_pct for f in findings)
    max_align_len = max(f.alignment_length_bp for f in findings)
    mean_mapq = round(sum(f.mean_mapq for f in findings) / len(findings), 2)
    max_ambiguity = max(f.ambiguity_flag for f in findings)

    missing: list[str] = []
    contradictory: list[str] = []

    qc_present_batches = [bid for bid in batch_ids if bid in qc_by_batch]
    if len(qc_present_batches) < len(batch_ids):
        missing.append("Missing QC summary for one or more supporting batches")

    low_qc_batches = [
        str(bid)
        for bid in qc_present_batches
        if (qc_by_batch[bid].mean_q_score or 0.0) < policy.candidate_min_mean_q
        or qc_by_batch[bid].accepted_reads == 0
    ]
    if low_qc_batches:
        contradictory.append(
            f"Batch QC below threshold (mean Q < {policy.candidate_min_mean_q} or 0 accepted reads)"
        )

    if max_ambiguity > policy.supported_max_ambiguity_flag:
        contradictory.append("Homologous gene/allele ambiguity detected across reference targets")

    if any(f.identity_pct < policy.candidate_min_identity_pct for f in findings):
        contradictory.append(
            f"One or more batches fell below {policy.candidate_min_identity_pct}% identity"
        )

    if any(f.aligned_coverage_pct < policy.candidate_min_coverage_pct for f in findings):
        contradictory.append(
            f"One or more batches fell below {policy.candidate_min_coverage_pct}% reference breadth"
        )

    if confirmatory_failed:
        contradictory.append("Confirmatory contig/genome analysis contradicted candidate match")

    if batch_count < policy.supported_min_batches:
        missing.append(
            f"Observed in {batch_count} batch(es); requires {policy.supported_min_batches} "
            "for multi-batch consistency"
        )

    if not confirmatory_passed and not confirmatory_failed:
        missing.append("No confirmatory contig/genome RGI or AMRFinderPlus validation")

    if host_linkage_evidence:
        host_linkage_status = host_linkage_evidence
    else:
        host_linkage_status = "unlinked"
        missing.append("No read/contig/assembly-level host linkage evidence")

    meets_candidate = (
        total_reads >= policy.candidate_min_reads
        and max_identity >= policy.candidate_min_identity_pct
        and max_coverage >= policy.candidate_min_coverage_pct
        and not low_qc_batches
        and not confirmatory_failed
    )

    qc_ok_for_supported = not policy.supported_require_qc_pass or (
        len(qc_present_batches) == len(batch_ids) and not low_qc_batches
    )
    meets_supported = (
        meets_candidate
        and total_reads >= policy.supported_min_reads
        and batch_count >= policy.supported_min_batches
        and max_identity >= policy.supported_min_identity_pct
        and max_coverage >= policy.supported_min_coverage_pct
        and max_ambiguity <= policy.supported_max_ambiguity_flag
        and qc_ok_for_supported
        and not contradictory
    )

    if (
        meets_supported
        and policy.is_validated_protocol
        and policy.validated_protocol_id
        and confirmatory_passed
    ):
        state: EvidenceState = "validated"
    elif meets_supported:
        state = "supported"
    elif meets_candidate:
        state = "candidate"
    else:
        state = "observed"

    if state == "validated":
        severity: OperationalSeverity = "high"
    elif state == "supported":
        severity = "medium"
    elif state == "candidate":
        severity = "low" if contradictory else "medium"
    else:
        severity = "info"

    gene = findings[0].gene_name
    accession = findings[0].accession
    screening_note = (
        "Screening-only unvalidated thresholds."
        if policy.screening_only and not policy.is_validated_protocol
        else f"Protocol {policy.validated_protocol_id or policy.policy_version}."
    )
    summary = (
        f"Marker {gene} ({accession}) observed across {total_reads} distinct read(s) in "
        f"{batch_count} batch(es); max identity {max_identity:.1f}%, max coverage "
        f"{max_coverage:.1f}%. Gene presence does not establish phenotypic resistance; "
        f"host linkage: {host_linkage_status}. {screening_note}"
    )

    return AmrEvidenceEvaluation(
        evidence_state=state,
        operational_severity=severity,
        total_distinct_reads=total_reads,
        batch_count=batch_count,
        max_identity_pct=round(max_identity, 2),
        max_coverage_pct=round(max_coverage, 2),
        max_alignment_length_bp=max_align_len,
        mean_mapq=mean_mapq,
        missing_evidence=missing,
        contradictory_evidence=contradictory,
        host_linkage_status=host_linkage_status,
        phenotype_claim="none_gene_presence_only",
        summary=summary,
    )


def aggregate_run_amr_evidence(
    db: Session,
    *,
    run_id: uuid.UUID,
    policy: EvidencePolicy | None = None,
    confirmatory_passed_accessions: set[str] | None = None,
    confirmatory_failed_accessions: set[str] | None = None,
    host_linked_accessions: dict[str, str] | None = None,
) -> list[Alert]:
    """Idempotently aggregate AMR findings across batches for a run and emit alert events."""
    run = db.get(SequencingRun, run_id)
    if run is None:
        raise ValueError(f"Run {run_id} not found")

    active_policy = policy or EvidencePolicy()
    policy_hash = active_policy.config_hash()
    source_mode: SourceMode = run.source_mode  # type: ignore[assignment]

    findings = list(
        db.scalars(
            select(AmrCandidateFinding)
            .where(AmrCandidateFinding.run_id == run_id)
            .order_by(AmrCandidateFinding.created_at.asc())
        )
    )
    if not findings:
        return []

    qc_rows = list(db.scalars(select(QcSummary).where(QcSummary.run_id == run_id)))
    qc_by_batch = {q.batch_id: q for q in qc_rows}

    grouped: dict[tuple[uuid.UUID, str, str], list[AmrCandidateFinding]] = {}
    for f in findings:
        grouped.setdefault((f.sample_id, f.accession, f.gene_name), []).append(f)

    alerts_out: list[Alert] = []
    now = datetime.now(UTC)

    for (sample_id, accession, gene_name), group_findings in grouped.items():
        evaluation = evaluate_amr_evidence(
            group_findings,
            qc_by_batch,
            active_policy,
            confirmatory_passed=accession in (confirmatory_passed_accessions or set()),
            confirmatory_failed=accession in (confirmatory_failed_accessions or set()),
            host_linkage_evidence=(host_linked_accessions or {}).get(accession),
        )

        batch_ids_str = sorted({str(f.batch_id) for f in group_findings})
        exec_ids_str = sorted({f.idempotency_key for f in group_findings})
        subject_key = f"{accession}:{gene_name}"

        existing_ev = next(
            (
                ev
                for ev in db.scalars(
                    select(EvidenceItem).where(
                        EvidenceItem.run_id == run_id,
                        EvidenceItem.sample_id == sample_id,
                        EvidenceItem.evidence_type == "amr_marker",
                    )
                )
                if accession in ev.reference_ids
            ),
            None,
        )

        metrics_payload: dict[str, Any] = {
            "gene_name": gene_name,
            "accession": accession,
            "total_distinct_reads": evaluation.total_distinct_reads,
            "batch_count": evaluation.batch_count,
            "max_identity_pct": evaluation.max_identity_pct,
            "max_coverage_pct": evaluation.max_coverage_pct,
            "max_alignment_length_bp": evaluation.max_alignment_length_bp,
            "mean_mapq": evaluation.mean_mapq,
        }
        caveats_payload: dict[str, Any] = {
            "missing_evidence": evaluation.missing_evidence,
            "contradictory_evidence": evaluation.contradictory_evidence,
            "host_linkage_status": evaluation.host_linkage_status,
            "phenotype_claim": evaluation.phenotype_claim,
            "policy_version": active_policy.policy_version,
            "policy_config_hash": policy_hash,
            "screening_only": active_policy.screening_only,
        }

        if existing_ev is None:
            existing_ev = EvidenceItem(
                run_id=run_id,
                sample_id=sample_id,
                evidence_type="amr_marker",
                evidence_state=evaluation.evidence_state,
                source_batch_ids=batch_ids_str,
                pipeline_execution_ids=exec_ids_str,
                reference_ids=[accession],
                metrics_json=metrics_payload,
                caveats_json=caveats_payload,
            )
            db.add(existing_ev)
            db.flush()
        else:
            existing_ev.evidence_state = evaluation.evidence_state
            existing_ev.source_batch_ids = batch_ids_str
            existing_ev.pipeline_execution_ids = exec_ids_str
            existing_ev.metrics_json = metrics_payload
            existing_ev.caveats_json = caveats_payload

        alert = db.scalar(
            select(Alert).where(
                Alert.run_id == run_id,
                Alert.sample_id == sample_id,
                Alert.category == "amr_marker",
                Alert.subject_key == subject_key,
            )
        )

        if alert is None:
            history_entry = {
                "timestamp": now.isoformat(),
                "from_state": None,
                "to_state": evaluation.evidence_state,
                "policy_version": active_policy.policy_version,
                "policy_config_hash": policy_hash,
                "batch_ids": batch_ids_str,
                "reason": "Initial cumulative AMR evidence evaluation",
            }
            alert = Alert(
                category="amr_marker",
                evidence_state=evaluation.evidence_state,
                operational_severity=evaluation.operational_severity,
                acknowledgement_status="open",
                sample_id=sample_id,
                run_id=run_id,
                subject_key=subject_key,
                title=f"AMR marker {gene_name} ({accession}) — {evaluation.evidence_state}",
                summary=evaluation.summary,
                evidence_item_ids=[str(existing_ev.id)],
                missing_evidence_json=evaluation.missing_evidence,
                contradictory_evidence_json=evaluation.contradictory_evidence,
                state_history_json=[history_entry],
                policy_version=active_policy.policy_version,
                policy_config_hash=policy_hash,
                last_evaluated_at=now,
            )
            db.add(alert)
            db.commit()
            db.refresh(alert)

            emit_run_event(
                db,
                run_id=run_id,
                sample_id=sample_id,
                event_type="alert.created",
                source_mode=source_mode,
                payload={
                    "alert_id": str(alert.id),
                    "category": alert.category,
                    "subject_key": subject_key,
                    "evidence_state": alert.evidence_state,
                    "operational_severity": alert.operational_severity,
                    "acknowledgement_status": alert.acknowledgement_status,
                    "policy_version": alert.policy_version,
                    "policy_config_hash": alert.policy_config_hash,
                },
            )
            alerts_out.append(alert)
            continue

        last_batches = (
            alert.state_history_json[-1].get("batch_ids", []) if alert.state_history_json else []
        )
        changed = (
            alert.evidence_state != evaluation.evidence_state
            or alert.operational_severity != evaluation.operational_severity
            or alert.policy_config_hash != policy_hash
            or alert.missing_evidence_json != evaluation.missing_evidence
            or alert.contradictory_evidence_json != evaluation.contradictory_evidence
            or last_batches != batch_ids_str
        )
        if not changed:
            alerts_out.append(alert)
            continue

        prev_state = alert.evidence_state
        history_entry = {
            "timestamp": now.isoformat(),
            "from_state": prev_state,
            "to_state": evaluation.evidence_state,
            "policy_version": active_policy.policy_version,
            "policy_config_hash": policy_hash,
            "batch_ids": batch_ids_str,
            "reason": (
                f"Policy changed to {active_policy.policy_version} ({policy_hash})"
                if alert.policy_config_hash != policy_hash
                else "Re-evaluated with updated batch/evidence inputs"
            ),
        }
        alert.evidence_state = evaluation.evidence_state
        alert.operational_severity = evaluation.operational_severity
        alert.title = f"AMR marker {gene_name} ({accession}) — {evaluation.evidence_state}"
        alert.summary = evaluation.summary
        alert.evidence_item_ids = [str(existing_ev.id)]
        alert.missing_evidence_json = evaluation.missing_evidence
        alert.contradictory_evidence_json = evaluation.contradictory_evidence
        alert.state_history_json = [*alert.state_history_json, history_entry]
        alert.policy_version = active_policy.policy_version
        alert.policy_config_hash = policy_hash
        alert.last_evaluated_at = now
        db.commit()
        db.refresh(alert)

        emit_run_event(
            db,
            run_id=run_id,
            sample_id=sample_id,
            event_type="alert.updated",
            source_mode=source_mode,
            payload={
                "alert_id": str(alert.id),
                "category": alert.category,
                "subject_key": subject_key,
                "from_state": prev_state,
                "evidence_state": alert.evidence_state,
                "operational_severity": alert.operational_severity,
                "acknowledgement_status": alert.acknowledgement_status,
                "policy_version": alert.policy_version,
                "policy_config_hash": alert.policy_config_hash,
            },
        )
        alerts_out.append(alert)

    return alerts_out


def acknowledge_alert_service(
    db: Session,
    *,
    alert_id: uuid.UUID,
    status_value: str,
    acknowledged_by: str | None = None,
    note: str | None = None,
) -> Alert | None:
    """Acknowledge/resolve/dismiss an alert without modifying its scientific evidence_state."""
    alert = db.get(Alert, alert_id)
    if alert is None:
        return None

    run = db.get(SequencingRun, alert.run_id)
    source_mode: SourceMode = run.source_mode if run else "file_import"  # type: ignore[assignment]

    alert.acknowledgement_status = status_value
    alert.acknowledged_by = acknowledged_by
    alert.acknowledged_at = datetime.now(UTC)
    alert.acknowledgement_note = note
    db.commit()
    db.refresh(alert)

    emit_run_event(
        db,
        run_id=alert.run_id,
        sample_id=alert.sample_id,
        event_type="alert.acknowledged",
        source_mode=source_mode,
        payload={
            "alert_id": str(alert.id),
            "acknowledgement_status": alert.acknowledgement_status,
            "evidence_state": alert.evidence_state,
            "acknowledged_by": alert.acknowledged_by,
        },
    )
    return alert
