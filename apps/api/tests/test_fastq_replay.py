import gzip
import uuid

import pytest
from sqlalchemy import create_engine, event, select
from sqlalchemy.orm import sessionmaker

from app.core.config import settings
from app.core.errors import ApiError
from app.db.base import Base
from app.models.entities import (
    InputArtifact,
    PipelineExecution,
    Project,
    ReadBatch,
    Sample,
    SequencingRun,
)
from app.services.fastq import FastqParseError, iter_fastq_batches, iter_fastq_records
from app.services.replay import (
    BATCH_GROUP,
    BATCH_STREAM,
    process_batch_message,
    recover_and_process_pending,
    replay_run_batches,
)
from app.workers.stream_queue import StreamMessage


class InMemoryStreamQueue:
    """Deterministic in-memory Redis Streams test double."""

    def __init__(self) -> None:
        self.published: list[StreamMessage] = []
        self.pending: list[StreamMessage] = []
        self.acked: set[str] = set()
        self._seq = 0

    def ensure_group(self, stream: str, group: str) -> None:
        return None

    def publish(self, stream: str, fields: dict[str, str]) -> str:
        self._seq += 1
        msg = StreamMessage(message_id=f"{self._seq}-0", fields=dict(fields))
        self.published.append(msg)
        return msg.message_id

    def read_group(
        self, stream: str, group: str, consumer: str, count: int = 10
    ) -> list[StreamMessage]:
        out: list[StreamMessage] = []
        while self.published and len(out) < count:
            msg = self.published.pop(0)
            self.pending.append(msg)
            out.append(msg)
        return out

    def ack(self, stream: str, group: str, message_id: str) -> None:
        self.acked.add(message_id)
        self.pending = [m for m in self.pending if m.message_id != message_id]

    def claim_pending(
        self, stream: str, group: str, consumer: str, min_idle_ms: int = 0, count: int = 10
    ) -> list[StreamMessage]:
        return list(self.pending[:count])


@pytest.fixture()
def env_setup(tmp_path, monkeypatch):
    data_root = tmp_path / "data"
    artifact_root = tmp_path / "artifacts"
    data_root.mkdir()
    artifact_root.mkdir()
    monkeypatch.setattr(settings, "data_root", data_root)
    monkeypatch.setattr(settings, "artifact_root", artifact_root)

    engine = create_engine(f"sqlite:///{tmp_path / 'replay.db'}")

    @event.listens_for(engine, "connect")
    def _fk(dbapi_conn, _rec):
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

    Base.metadata.create_all(engine)
    SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    db = SessionLocal()
    try:
        yield db, data_root
    finally:
        db.close()
        engine.dispose()


def _make_run(db, filename: str, run_code: str = "RUN-1"):
    proj = db.scalar(select(Project).where(Project.name == "ReplayProj"))
    if proj is None:
        proj = Project(name="ReplayProj")
        db.add(proj)
        db.commit()
        db.refresh(proj)

    sample = db.scalar(
        select(Sample).where(Sample.project_id == proj.id, Sample.sample_code == "S1")
    )
    if sample is None:
        sample = Sample(project_id=proj.id, sample_code="S1", source_type="mock_community")
        db.add(sample)
        db.commit()
        db.refresh(sample)

    run = SequencingRun(
        sample_id=sample.id,
        run_code=run_code,
        source_mode="simulated_replay",
        input_format="fastq",
        status="running",
        pipeline_profile_id="mvp-fastq-replay-v1",
    )
    db.add(run)
    db.commit()
    db.refresh(run)

    art = InputArtifact(
        run_id=run.id,
        storage_uri=filename,
        original_filename=filename,
        byte_size=10,
        sha256="0" * 64,
        format="fastq",
    )
    db.add(art)
    db.commit()
    db.refresh(art)
    return run, art


def test_fastq_valid_gzip_empty_malformed_and_duplicates(tmp_path):
    # Valid + duplicate IDs
    valid = tmp_path / "valid.fastq"
    valid.write_text(
        "@r1 desc\nACGT\n+\nIIII\n@r2\nTGCA\n+\nHHHH\n@r1\nAAAA\n+\nJJJJ\n",
        encoding="utf-8",
    )
    recs = list(iter_fastq_records(valid))
    assert [r.read_id for r in recs] == ["r1", "r2", "r1"]

    batches = list(iter_fastq_batches(valid, batch_size_reads=2))
    assert len(batches) == 2
    assert batches[0].read_count == 2
    assert batches[1].duplicate_read_ids == ("r1",)

    # Gzip support
    gz = tmp_path / "reads.fastq.gz"
    with gzip.open(gz, "wt", encoding="utf-8") as fh:
        fh.write("@g1\nACGT\n+\nIIII\n")
    assert len(list(iter_fastq_records(gz))) == 1

    # Empty file
    empty = tmp_path / "empty.fastq"
    empty.write_text("", encoding="utf-8")
    assert list(iter_fastq_batches(empty, batch_size_reads=10)) == []

    # Malformed length mismatch
    bad_len = tmp_path / "bad_len.fastq"
    bad_len.write_text("@r1\nACGT\n+\nII\n", encoding="utf-8")
    with pytest.raises(FastqParseError) as exc:
        list(iter_fastq_records(bad_len))
    assert exc.value.reason_code == "LENGTH_MISMATCH"

    # Malformed truncated
    trunc = tmp_path / "trunc.fastq"
    trunc.write_text("@r1\nACGT\n+\n", encoding="utf-8")
    with pytest.raises(FastqParseError) as exc2:
        list(iter_fastq_records(trunc))
    assert exc2.value.reason_code == "TRUNCATED_RECORD"


def test_deterministic_checksums_replay_rate_and_cancellation(env_setup):
    db, data_root = env_setup
    fq = data_root / "sample.fastq"
    fq.write_text(
        "".join(f"@r{i}\nACGTACGT\n+\nIIIIIIII\n" for i in range(1, 6)),
        encoding="utf-8",
    )

    run1, art1 = _make_run(db, "sample.fastq", "R-1")
    run2, art2 = _make_run(db, "sample.fastq", "R-2")

    sleeps: list[float] = []
    b1 = replay_run_batches(
        db, run1, art1, batch_size_reads=2, replay_speed_factor=10, sleep_fn=sleeps.append
    )
    b2 = replay_run_batches(db, run2, art2, batch_size_reads=2, replay_speed_factor=10)

    assert [b.batch_checksum for b in b1] == [b.batch_checksum for b in b2]
    assert [b.ordinal for b in b1] == [1, 2, 3]
    assert len(sleeps) == 3 and sleeps[0] == pytest.approx(0.001)

    # Idempotent re-run does not duplicate batches
    b1_again = replay_run_batches(db, run1, art1, batch_size_reads=2)
    assert len(b1_again) == 3
    assert len(db.scalars(select(ReadBatch).where(ReadBatch.run_id == run1.id)).all()) == 3

    # Cancellation stops further batching
    run3, art3 = _make_run(db, "sample.fastq", "R-CANCEL")
    run3.status = "cancelled"
    db.commit()
    b3 = replay_run_batches(db, run3, art3, batch_size_reads=2)
    assert b3 == []


def test_worker_crash_recovery_and_no_duplicate_counts(env_setup):
    db, data_root = env_setup
    fq = data_root / "crash.fastq"
    fq.write_text("@r1\nACGT\n+\nIIII\n@r2\nTGCA\n+\nHHHH\n", encoding="utf-8")

    run, art = _make_run(db, "crash.fastq", f"R-{uuid.uuid4().hex[:6]}")
    queue = InMemoryStreamQueue()
    replay_run_batches(db, run, art, batch_size_reads=2, queue=queue)

    msgs = queue.read_group(BATCH_STREAM, BATCH_GROUP, "worker-1", count=10)
    assert len(msgs) == 1

    # Simulate crash AFTER DB commit but BEFORE ack
    with pytest.raises(RuntimeError, match="Simulated worker crash"):
        process_batch_message(db, queue, msgs[0], simulate_crash_before_ack=True)

    assert len(queue.pending) == 1
    assert len(queue.acked) == 0

    # Restarted worker claims pending message, sees batch completed, acks without duplicate run
    newly_processed = recover_and_process_pending(db, queue, "worker-2")
    assert newly_processed == 0
    assert len(queue.pending) == 0
    assert len(queue.acked) == 1

    execs = db.scalars(select(PipelineExecution).where(PipelineExecution.run_id == run.id)).all()
    assert len(execs) == 1


def test_malformed_fastq_raises_api_error_in_replay(env_setup):
    db, data_root = env_setup
    bad = data_root / "bad.fastq"
    bad.write_text("NOT_A_HEADER\nACGT\n+\nIIII\n", encoding="utf-8")
    run, art = _make_run(db, "bad.fastq", "R-BAD")

    with pytest.raises(ApiError) as exc:
        replay_run_batches(db, run, art)
    assert exc.value.code == "MALFORMED_HEADER"
