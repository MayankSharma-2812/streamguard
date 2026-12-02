import uuid
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event, select
from sqlalchemy.orm import sessionmaker

from app.adapters.amr import (
    AmrAlignmentResult,
    Minimap2AmrAdapter,
    parse_paf_alignments,
)
from app.adapters.amr_catalog import build_test_amr_catalog
from app.adapters.amr_confirmatory import (
    AmrFinderPlusConfirmatoryAdapter,
    CardRgiConfirmatoryAdapter,
)
from app.core.config import settings
from app.db.base import Base
from app.db.session import get_db
from app.main import create_app
from app.models.entities import (
    AmrCandidateFinding,
    PipelineExecution,
    Project,
    ReadBatch,
    Sample,
    SequencingRun,
)
from app.services.replay import BATCH_STREAM
from app.workers.amr_worker import AMR_GROUP, process_amr_message
from tests.test_fastq_replay import InMemoryStreamQueue

# PAF columns: qname, qlen, qstart, qend, strand, tname, tlen, tstart, tend, nmatch, alen, mapq
PAF_FIXTURE = (
    # blaCTX-M-15: 2 distinct reads (r1, r2), high identity (~95%), >50% breadth -> candidate
    # Plus duplicate alignment for r1 (deduplicated) and r1 also hits blaCTX-M-14 (homolog)
    "read_1\t900\t10\t860\t+\tNG_048935.1\t876\t0\t850\t820\t850\t60\n"
    "read_1\t900\t50\t400\t+\tNG_048935.1\t876\t100\t450\t300\t350\t40\n"
    "read_2\t900\t20\t870\t+\tNG_048935.1\t876\t10\t860\t810\t850\t60\n"
    "read_1\t900\t10\t860\t+\tNG_048936.1\t876\t0\t850\t790\t850\t5\n"
    # sul1: 1 read, partial coverage (100/840 = 11.9%) and low identity (70%) -> observed only
    "read_3\t500\t0\t100\t+\tNG_048109.1\t840\t0\t100\t70\t100\t25\n"
)


class _FixtureAmrAdapter:
    tool_name = "minimap2"

    def __init__(self) -> None:
        self.catalog = build_test_amr_catalog()

    def check_availability(self):
        return ("completed", "2.28-fixture", "Available")

    def align_batch(self, batch_path: Path, work_dir: Path) -> AmrAlignmentResult:
        findings = parse_paf_alignments(PAF_FIXTURE, self.catalog)
        return AmrAlignmentResult(
            status="completed",
            tool_name=self.tool_name,
            tool_version="2.28-fixture",
            database_release=self.catalog.release,
            database_checksum=self.catalog.checksum,
            findings=findings,
            paf_output=PAF_FIXTURE,
            stdout="",
            stderr="",
            elapsed_ms=15,
            reason="Completed",
        )


@pytest.fixture()
def amr_env(tmp_path, monkeypatch):
    artifact_root = tmp_path / "artifacts"
    artifact_root.mkdir()
    monkeypatch.setattr(settings, "artifact_root", artifact_root)

    engine = create_engine(f"sqlite:///{tmp_path / 'amr.db'}")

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
            yield db, artifact_root, client
    finally:
        db.close()
        engine.dispose()


def test_parse_paf_homolog_ambiguity_partial_low_id_and_duplicates():
    catalog = build_test_amr_catalog()
    findings = {f.gene_name: f for f in parse_paf_alignments(PAF_FIXTURE, catalog)}

    ctx15 = findings["blaCTX-M-15"]
    assert ctx15.supporting_reads == 2  # read_1 deduplicated
    assert ctx15.supporting_read_ids == ("read_1", "read_2")
    assert ctx15.evidence_state == "candidate"
    assert ctx15.ambiguity_flag is True
    assert "blaCTX-M-14" in ctx15.ambiguity_note
    assert ctx15.host_linkage_status == "unlinked"

    sul1 = findings["sul1"]
    assert sul1.supporting_reads == 1
    assert sul1.aligned_coverage_pct < 50.0
    assert sul1.identity_pct < 85.0
    assert sul1.evidence_state == "observed"


def test_minimap2_unavailable_missing_db_and_confirmatory_rejects_fastq(tmp_path, monkeypatch):
    # Missing binary -> tool_unavailable
    a1 = Minimap2AmrAdapter(binary_path="nonexistent-minimap2-bin")
    assert a1.align_batch(tmp_path / "b.fastq", tmp_path / "w").status == "tool_unavailable"

    # Binary present, missing catalog/FASTA -> not_configured
    monkeypatch.setattr("shutil.which", lambda _n: "/usr/bin/echo")
    a2 = Minimap2AmrAdapter(binary_path="echo", reference_fasta=None, catalog=None)
    assert a2.align_batch(tmp_path / "b.fastq", tmp_path / "w").status == "not_configured"

    # Confirmatory adapters reject raw FASTQ
    with pytest.raises(ValueError, match="not validated for raw ONT FASTQ"):
        CardRgiConfirmatoryAdapter().run_confirmation(tmp_path / "r.fastq", "fastq")
    with pytest.raises(ValueError, match="use assembled contigs or genomes"):
        AmrFinderPlusConfirmatoryAdapter().run_confirmation(tmp_path / "r.fastq", "fastq")


def test_amr_worker_artifact_persistence_idempotency_and_api(amr_env):
    db, artifact_root, client = amr_env

    proj = Project(name=f"AP-{uuid.uuid4().hex[:6]}")
    db.add(proj)
    db.commit()
    db.refresh(proj)

    sample = Sample(project_id=proj.id, sample_code="S-AMR", source_type="wastewater")
    db.add(sample)
    db.commit()
    db.refresh(sample)

    run = SequencingRun(
        sample_id=sample.id,
        run_code="R-AMR",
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
    (run_dir / "batch_0001.fastq").write_text("@read_1\nACGT\n+\nIIII\n", encoding="utf-8")

    batch = ReadBatch(
        run_id=run.id,
        ordinal=1,
        batch_checksum="amrchk1",
        read_count=1,
        first_read_index=1,
        last_read_index=1,
        artifact_uri=f"{run.id}/batch_0001.fastq",
        status="queued",
    )
    db.add(batch)
    db.commit()
    db.refresh(batch)

    queue = InMemoryStreamQueue()
    adapter = _FixtureAmrAdapter()

    # First run
    queue.publish(BATCH_STREAM, {"run_id": str(run.id), "batch_id": str(batch.id)})
    m1 = queue.read_group(BATCH_STREAM, AMR_GROUP, "amr-w1")[0]
    assert process_amr_message(db, queue, m1, adapter) is True

    # Repeated identical batch input -> idempotent, no duplicate AmrCandidateFinding rows
    queue.publish(BATCH_STREAM, {"run_id": str(run.id), "batch_id": str(batch.id)})
    m2 = queue.read_group(BATCH_STREAM, AMR_GROUP, "amr-w1")[0]
    assert process_amr_message(db, queue, m2, adapter) is True

    rows = db.scalars(select(AmrCandidateFinding).where(AmrCandidateFinding.run_id == run.id)).all()
    assert len(rows) == 3  # blaCTX-M-15, blaCTX-M-14, sul1

    exec_row = db.scalar(
        select(PipelineExecution).where(
            PipelineExecution.run_id == run.id, PipelineExecution.stage_name == "amr"
        )
    )
    assert exec_row is not None and exec_row.result_artifact_uri is not None
    assert (artifact_root / exec_row.result_artifact_uri).is_file()

    api_resp = client.get(f"/api/v1/samples/{sample.id}/amr-findings")
    assert api_resp.status_code == 200
    body = api_resp.json()
    assert body["status"] == "available"
    assert len(body["findings"]) == 3
