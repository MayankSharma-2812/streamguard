import subprocess
import uuid
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event, select
from sqlalchemy.orm import sessionmaker

from app.adapters.taxonomy import (
    Kraken2Adapter,
    TaxonCount,
    TaxonomyAdapterResult,
    parse_kraken2_report,
)
from app.core.config import settings
from app.db.base import Base
from app.db.session import get_db
from app.main import create_app
from app.models.entities import (
    PipelineExecution,
    Project,
    ReadBatch,
    RunEvent,
    Sample,
    SequencingRun,
    TaxonomySummary,
)
from app.services.replay import BATCH_STREAM
from app.workers.taxonomy_worker import TAXONOMY_GROUP, process_taxonomy_message
from tests.test_fastq_replay import InMemoryStreamQueue

MOCK_KRAKEN_REPORT = (
    " 20.00\t20\t20\tU\t0\tunclassified\n"
    " 80.00\t80\t0\tR\t1\troot\n"
    " 50.00\t50\t15\tF\t543\tEnterobacteriaceae\n"
    " 35.00\t35\t15\tG\t561\tEscherichia\n"
    " 30.00\t30\t30\tS\t1639\tListeria monocytogenes\n"
)


class _FixtureTaxonomyAdapter:
    tool_name = "kraken2"

    def __init__(self, status: str = "completed") -> None:
        self._status = status

    def check_availability(self):
        return ("completed", "2.1.3-fixture", "Available")

    def classify_batch(self, batch_path: Path, work_dir: Path) -> TaxonomyAdapterResult:
        if self._status == "timed_out":
            return TaxonomyAdapterResult(
                status="timed_out",
                tool_name=self.tool_name,
                tool_version="2.1.3-fixture",
                database_release="zymo-demo-db",
                database_checksum="dbchk123",
                classified_reads=0,
                unclassified_reads=0,
                ambiguous_reads=0,
                taxa=(),
                stdout="",
                stderr="timed out",
                elapsed_ms=100,
                reason="Timed out after 1s",
            )
        classified, unclassified, ambiguous, taxa = parse_kraken2_report(MOCK_KRAKEN_REPORT)
        return TaxonomyAdapterResult(
            status="completed",
            tool_name=self.tool_name,
            tool_version="2.1.3-fixture",
            database_release="zymo-demo-db",
            database_checksum="dbchk123",
            classified_reads=classified,
            unclassified_reads=unclassified,
            ambiguous_reads=ambiguous,
            taxa=taxa,
            stdout="100 sequences processed",
            stderr="",
            elapsed_ms=25,
            reason="Completed",
        )


@pytest.fixture()
def tax_env(tmp_path, monkeypatch):
    artifact_root = tmp_path / "artifacts"
    artifact_root.mkdir()
    monkeypatch.setattr(settings, "artifact_root", artifact_root)

    engine = create_engine(f"sqlite:///{tmp_path / 'tax.db'}")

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


def _seed_run_batch(db, artifact_root):
    proj = Project(name=f"TP-{uuid.uuid4().hex[:6]}")
    db.add(proj)
    db.commit()
    db.refresh(proj)

    sample = Sample(project_id=proj.id, sample_code="S-TAX", source_type="mock_community")
    db.add(sample)
    db.commit()
    db.refresh(sample)

    run = SequencingRun(
        sample_id=sample.id,
        run_code="R-TAX",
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
    batch_file.write_text("@r1\nACGT\n+\nIIII\n", encoding="utf-8")

    batch = ReadBatch(
        run_id=run.id,
        ordinal=1,
        batch_checksum="taxchk1",
        read_count=1,
        first_read_index=1,
        last_read_index=1,
        artifact_uri=f"{run.id}/batch_0001.fastq",
        status="queued",
    )
    db.add(batch)
    db.commit()
    db.refresh(batch)
    return sample, run, batch


def test_kraken2_unavailable_missing_db_and_timeout(tmp_path, monkeypatch):
    # 1. Missing binary -> tool_unavailable
    adapter = Kraken2Adapter(binary_path="nonexistent-kraken2-bin")
    res = adapter.classify_batch(tmp_path / "b.fastq", tmp_path / "work")
    assert res.status == "tool_unavailable"
    assert res.classified_reads == 0

    # 2. Binary present, missing DB -> not_configured
    monkeypatch.setattr("shutil.which", lambda _name: "/usr/bin/echo")
    adapter_no_db = Kraken2Adapter(binary_path="echo", db_path=tmp_path / "missing-db")
    res_no_db = adapter_no_db.classify_batch(tmp_path / "b.fastq", tmp_path / "work")
    assert res_no_db.status == "not_configured"

    # 3. Timeout handling -> timed_out
    db_dir = tmp_path / "db"
    db_dir.mkdir()

    def _raise_timeout(*args, **kwargs):
        raise subprocess.TimeoutExpired(cmd="kraken2", timeout=1)

    monkeypatch.setattr("subprocess.run", _raise_timeout)
    adapter_to = Kraken2Adapter(binary_path="echo", db_path=db_dir, timeout_seconds=1)
    res_to = adapter_to.classify_batch(tmp_path / "b.fastq", tmp_path / "work")
    assert res_to.status == "timed_out"


def test_parse_kraken2_report_handles_unclassified_and_ambiguous_ranks():
    classified, unclassified, ambiguous, taxa = parse_kraken2_report(MOCK_KRAKEN_REPORT)
    assert unclassified == 20
    assert classified == 60  # 15 family + 15 genus + 30 species
    assert ambiguous == 30  # 15 family + 15 genus
    assert any(isinstance(t, TaxonCount) and t.supported_rank == "family" for t in taxa)


def test_taxonomy_worker_persistence_timeout_and_references_api(tax_env):
    db, artifact_root, client = tax_env
    sample, run, batch = _seed_run_batch(db, artifact_root)

    queue = InMemoryStreamQueue()
    queue.publish(BATCH_STREAM, {"run_id": str(run.id), "batch_id": str(batch.id)})
    msg = queue.read_group(BATCH_STREAM, TAXONOMY_GROUP, "tax-w1")[0]

    # Completed run persists TaxonomySummary, stdout/stderr logs, and PipelineExecution
    ok = process_taxonomy_message(db, queue, msg, _FixtureTaxonomyAdapter("completed"))
    assert ok is True
    tax_rows = db.scalars(select(TaxonomySummary).where(TaxonomySummary.run_id == run.id)).all()
    assert len(tax_rows) == 1

    exec_row = db.scalar(
        select(PipelineExecution).where(
            PipelineExecution.run_id == run.id, PipelineExecution.stage_name == "taxonomy"
        )
    )
    assert exec_row is not None
    assert exec_row.stdout_artifact_uri is not None
    assert (artifact_root / exec_row.stdout_artifact_uri).is_file()

    # API returns aggregated taxonomy
    api_tax = client.get(f"/api/v1/samples/{sample.id}/taxonomy")
    assert api_tax.status_code == 200
    body = api_tax.json()
    assert body["status"] == "available"
    assert body["classified_reads"] == 60
    assert body["unclassified_reads"] == 20

    # Timeout emits stage.failed
    sample2, run2, batch2 = _seed_run_batch(db, artifact_root)
    queue.publish(BATCH_STREAM, {"run_id": str(run2.id), "batch_id": str(batch2.id)})
    msg2 = queue.read_group(BATCH_STREAM, TAXONOMY_GROUP, "tax-w1")[0]
    ok2 = process_taxonomy_message(db, queue, msg2, _FixtureTaxonomyAdapter("timed_out"))
    assert ok2 is False
    failed_ev = db.scalar(
        select(RunEvent).where(RunEvent.run_id == run2.id, RunEvent.event_type == "stage.failed")
    )
    assert failed_ev is not None

    # References/tools health endpoint
    tools = client.get("/api/v1/references/tools")
    assert tools.status_code == 200
    names = {t["name"] for t in tools.json()}
    assert {"fastq-replay-adapter", "kraken2", "minimap2"}.issubset(names)
