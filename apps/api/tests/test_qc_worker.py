import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event, select
from sqlalchemy.orm import sessionmaker

from app.core.config import settings
from app.db.base import Base
from app.db.session import get_db
from app.main import create_app
from app.models.entities import (
    PipelineExecution,
    Project,
    QcSummary,
    ReadBatch,
    RunEvent,
    Sample,
    SequencingRun,
)
from app.services.qc import DEFAULT_QC_PROFILE, compute_batch_qc
from app.services.replay import BATCH_STREAM, replay_run_batches
from app.workers.qc_worker import QC_GROUP, process_qc_message
from tests.test_fastq_replay import InMemoryStreamQueue


@pytest.fixture()
def qc_env(tmp_path, monkeypatch):
    data_root = tmp_path / "data"
    artifact_root = tmp_path / "artifacts"
    data_root.mkdir()
    artifact_root.mkdir()
    monkeypatch.setattr(settings, "data_root", data_root)
    monkeypatch.setattr(settings, "artifact_root", artifact_root)

    engine = create_engine(f"sqlite:///{tmp_path / 'qc.db'}")

    @event.listens_for(engine, "connect")
    def _fk(dbapi_conn, _rec):
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

    Base.metadata.create_all(engine)
    SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    db = SessionLocal()
    app = create_app()
    app.dependency_overrides[get_db] = lambda: db
    try:
        with TestClient(app) as client:
            yield db, data_root, artifact_root, client
    finally:
        db.close()
        engine.dispose()


def _create_run_and_batch(db, artifact_root, batch_text: str, checksum: str = "chk1"):
    proj = Project(name=f"P-{uuid.uuid4().hex[:6]}")
    db.add(proj)
    db.commit()
    db.refresh(proj)

    sample = Sample(project_id=proj.id, sample_code="S1", source_type="mock_community")
    db.add(sample)
    db.commit()
    db.refresh(sample)

    run = SequencingRun(
        sample_id=sample.id,
        run_code="R-QC",
        source_mode="simulated_replay",
        input_format="fastq",
        status="running",
        pipeline_profile_id="mvp-fastq-replay-v1",
    )
    db.add(run)
    db.commit()
    db.refresh(run)

    run_dir = artifact_root / str(run.id)
    run_dir.mkdir(parents=True, exist_ok=True)
    batch_file = run_dir / "batch_0001.fastq"
    batch_file.write_text(batch_text, encoding="utf-8")

    batch = ReadBatch(
        run_id=run.id,
        ordinal=1,
        batch_checksum=checksum,
        read_count=1,
        first_read_index=1,
        last_read_index=1,
        artifact_uri=f"{run.id}/batch_0001.fastq",
        status="queued",
    )
    db.add(batch)
    db.commit()
    db.refresh(batch)
    return run, batch


def test_qc_metrics_filtering_empty_and_determinism(tmp_path):
    # 1 good read (120bp Q=30), 1 too short (20bp), 1 low Q (120bp Q=2), 1 high N (120bp 50% N)
    good_seq = "A" * 120
    good_qual = "?" * 120  # ASCII 63 - 33 = Q30
    low_q_qual = "#" * 120  # ASCII 35 - 33 = Q2
    ambig_seq = ("N" * 60) + ("A" * 60)

    fq = tmp_path / "mix.fastq"
    fq.write_text(
        f"@good\n{good_seq}\n+\n{good_qual}\n"
        f"@short\n{'ACGT' * 5}\n+\n{'?' * 20}\n"
        f"@lowq\n{good_seq}\n+\n{low_q_qual}\n"
        f"@ambig\n{ambig_seq}\n+\n{good_qual}\n",
        encoding="utf-8",
    )

    m1 = compute_batch_qc(fq, DEFAULT_QC_PROFILE)
    m2 = compute_batch_qc(fq, DEFAULT_QC_PROFILE)
    assert m1 == m2
    assert m1.total_reads == 4
    assert m1.accepted_reads == 1
    assert m1.rejected_reads == 3
    assert m1.rejection_reasons == {"TOO_SHORT": 1, "LOW_MEAN_Q": 1, "HIGH_AMBIGUOUS_RATE": 1}

    # Empty batch does not invent stats
    empty = tmp_path / "empty.fastq"
    empty.write_text("", encoding="utf-8")
    m_empty = compute_batch_qc(empty, DEFAULT_QC_PROFILE)
    assert m_empty.total_reads == 0
    assert m_empty.min_length is None
    assert m_empty.mean_q_score is None


def test_qc_worker_idempotency_crash_recovery_and_api(qc_env):
    db, data_root, _art_root, client = qc_env
    good_seq = "ACGT" * 30
    good_qual = "?" * 120
    fq = data_root / "qc.fastq"
    fq.write_text(f"@r1\n{good_seq}\n+\n{good_qual}\n", encoding="utf-8")

    # Register project/sample/run/artifact via API
    p = client.post("/api/v1/projects", json={"name": "QC-Proj"}).json()
    s = client.post(
        f"/api/v1/projects/{p['id']}/samples",
        json={"sample_code": "S-QC", "source_type": "mock_community"},
    ).json()
    art = client.post("/api/v1/artifacts", json={"relative_path": "qc.fastq"}).json()
    run_id = client.post(
        "/api/v1/runs",
        json={"sample_id": s["id"], "run_code": "R-QC-API", "input_artifact_id": art["id"]},
    ).json()["id"]

    run = db.get(SequencingRun, uuid.UUID(run_id))
    art_row = db.get(type(run.artifacts[0]), uuid.UUID(art["id"]))
    queue = InMemoryStreamQueue()
    replay_run_batches(db, run, art_row, batch_size_reads=10, queue=queue)

    msgs = queue.read_group(BATCH_STREAM, QC_GROUP, "qc-w1", count=10)
    assert len(msgs) == 1

    # Simulate crash before ACK
    with pytest.raises(RuntimeError, match="Simulated QC worker crash"):
        process_qc_message(db, queue, msgs[0], simulate_crash_before_ack=True)
    assert len(queue.pending) == 1

    # Retry on pending message -> idempotent, no duplicate QcSummary or PipelineExecution
    claimed = queue.claim_pending(BATCH_STREAM, QC_GROUP, "qc-w2")
    assert len(claimed) == 1
    assert process_qc_message(db, queue, claimed[0]) is False
    assert len(queue.pending) == 0

    assert len(db.scalars(select(QcSummary).where(QcSummary.run_id == run.id)).all()) == 1
    execs = db.scalars(select(PipelineExecution).where(PipelineExecution.run_id == run.id)).all()
    assert len(execs) == 1

    qc_resp = client.get(f"/api/v1/runs/{run_id}/qc")
    assert qc_resp.status_code == 200
    body = qc_resp.json()
    assert body["status"] == "available"
    assert body["total_reads"] == 1
    assert body["accepted_reads"] == 1


def test_qc_worker_malformed_batch_emits_stage_failed(qc_env):
    db, _data_root, art_root, _client = qc_env
    run, batch = _create_run_and_batch(db, art_root, "@bad\nACGT\n+\nII\n", checksum="badchk")

    queue = InMemoryStreamQueue()
    queue.publish(BATCH_STREAM, {"run_id": str(run.id), "batch_id": str(batch.id)})
    msg = queue.read_group(BATCH_STREAM, QC_GROUP, "qc-w1")[0]

    assert process_qc_message(db, queue, msg) is False
    assert len(queue.pending) == 0

    exec_row = db.scalar(select(PipelineExecution).where(PipelineExecution.run_id == run.id))
    assert exec_row is not None and exec_row.status == "failed"

    failed_ev = db.scalar(
        select(RunEvent).where(RunEvent.run_id == run.id, RunEvent.event_type == "stage.failed")
    )
    assert failed_ev is not None
    assert failed_ev.payload_json["reason_code"] == "LENGTH_MISMATCH"
