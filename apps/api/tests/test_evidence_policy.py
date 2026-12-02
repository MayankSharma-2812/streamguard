"""Synthetic unit & integration tests for cumulative evidence and alert policy.

All findings, QC metrics, and alerts in this file are SYNTHETIC_TEST_EVIDENCE
(DEMO / SIMULATED) created solely to verify state-transition and policy logic.
"""

import json
import uuid
from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from jsonschema import validate as jsonschema_validate
from sqlalchemy import create_engine, event, select
from sqlalchemy.orm import Session, sessionmaker

from app.db.base import Base
from app.db.session import get_db
from app.main import create_app
from app.models.entities import (
    AmrCandidateFinding,
    Project,
    QcSummary,
    ReadBatch,
    RunEvent,
    Sample,
    SequencingRun,
)
from app.services.events import list_events_after, to_event_envelope
from app.services.evidence_policy import (
    EvidencePolicy,
    aggregate_run_amr_evidence,
    evaluate_amr_evidence,
)


def _load_event_schema() -> dict[str, object]:
    schema_path = Path(__file__).resolve().parents[3] / "schemas" / "event-envelope.schema.json"
    return json.loads(schema_path.read_text(encoding="utf-8"))  # type: ignore[no-any-return]


def _make_synthetic_finding(
    *,
    run_id: uuid.UUID,
    sample_id: uuid.UUID,
    batch_id: uuid.UUID,
    read_ids: list[str],
    identity_pct: float = 95.0,
    aligned_coverage_pct: float = 88.0,
    alignment_length_bp: int = 820,
    mean_mapq: float = 55.0,
    ambiguity_flag: int = 0,
    accession: str = "NG_048935.1",
    gene_name: str = "blaCTX-M-15",
) -> AmrCandidateFinding:
    return AmrCandidateFinding(
        run_id=run_id,
        sample_id=sample_id,
        batch_id=batch_id,
        idempotency_key=f"synth:{batch_id}:{accession}:{uuid.uuid4().hex[:6]}",
        accession=accession,
        gene_name=gene_name,
        resistance_class="beta-lactam",
        mechanism="class A extended-spectrum beta-lactamase",
        evidence_state="candidate",
        identity_pct=identity_pct,
        aligned_coverage_pct=aligned_coverage_pct,
        alignment_length_bp=alignment_length_bp,
        supporting_reads=len(read_ids),
        mean_mapq=mean_mapq,
        ambiguity_flag=ambiguity_flag,
        ambiguity_note="SYNTHETIC_TEST_EVIDENCE",
        supporting_read_ids_json=read_ids,
        database_release="test-amr-catalog-v1",
        database_checksum="synthetic-sha256",
        tool_name="minimap2",
        tool_version="2.28-synthetic",
        checkpoint="batch_0001",
    )


def _make_synthetic_qc(
    *,
    run_id: uuid.UUID,
    batch_id: uuid.UUID,
    mean_q: float = 18.0,
    accepted_reads: int = 50,
) -> QcSummary:
    return QcSummary(
        run_id=run_id,
        batch_id=batch_id,
        idempotency_key=f"synthetic:{batch_id}",
        profile_version="qc-default-v1",
        config_hash="synthetic-qc-hash",
        total_reads=accepted_reads,
        accepted_reads=accepted_reads,
        rejected_reads=0,
        min_length=500,
        max_length=1500,
        mean_length=900.0,
        median_length=900.0,
        mean_q_score=mean_q,
        ambiguous_base_rate=0.001,
        rejection_reasons_json={},
    )


def test_single_low_quality_read_stays_observed_and_no_unlinked_host() -> None:
    """SYNTHETIC_TEST_EVIDENCE: 1 low-quality read must never become candidate or supported."""
    run_id, sample_id, batch_id = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    finding = _make_synthetic_finding(
        run_id=run_id,
        sample_id=sample_id,
        batch_id=batch_id,
        read_ids=["synth_read_1"],
        identity_pct=82.0,
        aligned_coverage_pct=40.0,
        mean_mapq=5.0,
    )
    qc = _make_synthetic_qc(
        run_id=run_id,
        batch_id=batch_id,
        mean_q=6.5,
    )
    policy = EvidencePolicy()
    ev = evaluate_amr_evidence([finding], {batch_id: qc}, policy)

    assert ev.evidence_state == "observed"
    assert ev.operational_severity == "info"
    assert ev.host_linkage_status == "unlinked"
    assert ev.phenotype_claim == "none_gene_presence_only"
    assert "outbreak confirmed" not in ev.summary.lower()
    assert any("QC below threshold" in c for c in ev.contradictory_evidence)
    assert any("host linkage" in m.lower() for m in ev.missing_evidence)


def test_state_transitions_and_contradictory_or_missing_evidence() -> None:
    """SYNTHETIC_TEST_EVIDENCE: observed -> candidate -> supported -> validated transitions."""
    run_id, sample_id = uuid.uuid4(), uuid.uuid4()
    b1, b2 = uuid.uuid4(), uuid.uuid4()
    policy = EvidencePolicy()

    f1 = _make_synthetic_finding(
        run_id=run_id,
        sample_id=sample_id,
        batch_id=b1,
        read_ids=["synth_r1", "synth_r2", "synth_r3"],
    )
    # Missing QC for b1 -> cannot be supported even with enough reads if single batch
    ev_candidate = evaluate_amr_evidence([f1], {}, policy)
    assert ev_candidate.evidence_state == "candidate"
    assert any("Missing QC summary" in m for m in ev_candidate.missing_evidence)

    # Add second batch + QC for both -> supported
    f2 = _make_synthetic_finding(
        run_id=run_id,
        sample_id=sample_id,
        batch_id=b2,
        read_ids=["synth_r4", "synth_r5"],
    )
    qc1 = _make_synthetic_qc(run_id=run_id, batch_id=b1)
    qc2 = _make_synthetic_qc(run_id=run_id, batch_id=b2)
    ev_supported = evaluate_amr_evidence([f1, f2], {b1: qc1, b2: qc2}, policy)
    assert ev_supported.evidence_state == "supported"
    assert ev_supported.total_distinct_reads == 5
    assert ev_supported.batch_count == 2

    # Homologous ambiguity contradicts supported -> drops back to candidate
    f2_ambig = _make_synthetic_finding(
        run_id=run_id,
        sample_id=sample_id,
        batch_id=b2,
        read_ids=["synth_r4", "synth_r5"],
        ambiguity_flag=1,
    )
    ev_ambig = evaluate_amr_evidence([f1, f2_ambig], {b1: qc1, b2: qc2}, policy)
    assert ev_ambig.evidence_state == "candidate"
    assert any("Homologous gene/allele ambiguity" in c for c in ev_ambig.contradictory_evidence)

    # Validated requires explicit validated protocol + confirmatory_passed=True
    validated_policy = EvidencePolicy(
        policy_version="validated-bench-v1",
        screening_only=False,
        is_validated_protocol=True,
        validated_protocol_id="PROTO-MOCK-001",
    )
    ev_validated = evaluate_amr_evidence(
        [f1, f2], {b1: qc1, b2: qc2}, validated_policy, confirmatory_passed=True
    )
    assert ev_validated.evidence_state == "validated"
    assert ev_validated.operational_severity == "high"


@pytest.fixture()
def evidence_env(tmp_path: Path) -> Iterator[tuple[Session, TestClient]]:
    engine = create_engine(f"sqlite:///{tmp_path / 'evidence.db'}")

    @event.listens_for(engine, "connect")
    def _fk(dbapi_conn: object, _rec: object) -> None:
        cur = dbapi_conn.cursor()  # type: ignore[attr-defined]
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

    Base.metadata.create_all(engine)
    session_local = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    db = session_local()
    test_app = create_app()
    test_app.dependency_overrides[get_db] = lambda: db
    try:
        with TestClient(test_app) as client:
            yield db, client
    finally:
        db.close()


def test_idempotent_aggregation_policy_change_and_acknowledgement_api(
    evidence_env: tuple[Session, TestClient],
) -> None:
    """SYNTHETIC_TEST_EVIDENCE: DB aggregation, idempotency, policy change, and ack isolation."""
    db, client = evidence_env
    suffix = uuid.uuid4().hex[:8]
    if True:
        proj = Project(name=f"synth-ev-proj-{suffix}", description="SYNTHETIC_TEST_EVIDENCE")
        db.add(proj)
        db.flush()
        sample = Sample(
            project_id=proj.id,
            sample_code=f"synth-sample-{suffix}",
            source_type="wastewater",
        )
        db.add(sample)
        db.flush()
        run = SequencingRun(
            sample_id=sample.id,
            run_code=f"synth-run-{suffix}",
            source_mode="simulated_replay",
            input_format="fastq",
            pipeline_profile_id="ont-screening-v1",
            status="running",
        )
        db.add(run)
        db.flush()
        b1 = ReadBatch(
            run_id=run.id,
            ordinal=1,
            read_count=10,
            first_read_index=0,
            last_read_index=9,
            batch_checksum=f"synth-b1-{suffix}",
            artifact_uri=f"synthetic://b1-{suffix}.fastq",
        )
        b2 = ReadBatch(
            run_id=run.id,
            ordinal=2,
            read_count=10,
            first_read_index=10,
            last_read_index=19,
            batch_checksum=f"synth-b2-{suffix}",
            artifact_uri=f"synthetic://b2-{suffix}.fastq",
        )
        db.add_all([b1, b2])
        db.flush()
        db.add_all(
            [
                _make_synthetic_qc(run_id=run.id, batch_id=b1.id),
                _make_synthetic_qc(run_id=run.id, batch_id=b2.id),
                _make_synthetic_finding(
                    run_id=run.id,
                    sample_id=sample.id,
                    batch_id=b1.id,
                    read_ids=["sr1", "sr2", "sr3"],
                ),
                _make_synthetic_finding(
                    run_id=run.id,
                    sample_id=sample.id,
                    batch_id=b2.id,
                    read_ids=["sr4", "sr5"],
                ),
            ]
        )
        db.commit()

        # First aggregation -> creates alert in "supported"
        alerts1 = aggregate_run_amr_evidence(db, run_id=run.id)
        assert len(alerts1) == 1
        alert_id = alerts1[0].id
        assert alerts1[0].evidence_state == "supported"
        assert len(alerts1[0].state_history_json) == 1

        # Second aggregation with same inputs & policy -> idempotent (no new history or event)
        alerts2 = aggregate_run_amr_evidence(db, run_id=run.id)
        assert len(alerts2) == 1
        assert len(alerts2[0].state_history_json) == 1
        events_before = list(db.scalars(select(RunEvent).where(RunEvent.run_id == run.id)))
        assert [e.event_type for e in events_before] == ["alert.created"]

        # Policy change (stricter supported_min_reads=10) -> downgrades & emits alert.updated
        stricter = EvidencePolicy(
            policy_version="screening-v2-strict",
            supported_min_reads=10,
        )
        alerts3 = aggregate_run_amr_evidence(db, run_id=run.id, policy=stricter)
        assert alerts3[0].evidence_state == "candidate"
        assert alerts3[0].policy_version == "screening-v2-strict"
        assert alerts3[0].policy_config_hash == stricter.config_hash()
        assert len(alerts3[0].state_history_json) == 2

        # Acknowledge via API -> NEVER changes evidence_state or operational_severity
        ack_resp = client.post(
            f"/api/v1/alerts/{alert_id}/acknowledge",
            json={
                "status": "acknowledged",
                "acknowledged_by": "researcher-1",
                "note": "SYNTHETIC_TEST_EVIDENCE reviewed",
            },
        )
        assert ack_resp.status_code == 200
        ack_body = ack_resp.json()
        assert ack_body["acknowledgement_status"] == "acknowledged"
        assert ack_body["evidence_state"] == "candidate"
        assert ack_body["acknowledged_by"] == "researcher-1"

        # Verify emitted events conform to event-envelope.schema.json
        schema = _load_event_schema()
        envelopes = [
            to_event_envelope(ev).model_dump(mode="json") for ev in list_events_after(db, run.id, 0)
        ]
        assert [e["event_type"] for e in envelopes] == [
            "alert.created",
            "alert.updated",
            "alert.acknowledged",
        ]
        for env in envelopes:
            jsonschema_validate(instance=env, schema=schema)
