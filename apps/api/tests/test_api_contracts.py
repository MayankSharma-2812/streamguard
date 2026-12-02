import json
import uuid
from pathlib import Path

import jsonschema
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from app.core.config import settings
from app.db.base import Base
from app.db.session import get_db
from app.main import create_app


@pytest.fixture()
def client(tmp_path, monkeypatch):
    data_root = tmp_path / "data"
    data_root.mkdir()
    sample_fastq = data_root / "tiny.fastq"
    sample_fastq.write_text("@r1\nACGT\n+\nIIII\n", encoding="utf-8")

    outside = tmp_path / "secret.txt"
    outside.write_text("do-not-read", encoding="utf-8")
    symlink_escape = data_root / "escape.fastq"
    symlink_escape.symlink_to(outside)

    monkeypatch.setattr(settings, "data_root", data_root)
    artifact_root = tmp_path / "artifacts"
    artifact_root.mkdir()
    monkeypatch.setattr(settings, "artifact_root", artifact_root)

    db_file = tmp_path / "test_contracts.db"
    engine = create_engine(f"sqlite:///{db_file}")

    @event.listens_for(engine, "connect")
    def _enable_sqlite_fks(dbapi_conn, _conn_record):
        cursor = dbapi_conn.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    Base.metadata.create_all(engine)
    TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    session = TestingSession()

    app = create_app()

    def _override_db():
        yield session

    app.dependency_overrides[get_db] = _override_db
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        session.close()
        engine.dispose()


def _load_event_schema() -> dict:
    schema_path = Path(__file__).resolve().parents[3] / "schemas" / "event-envelope.schema.json"
    return json.loads(schema_path.read_text(encoding="utf-8"))


def test_artifact_path_traversal_and_registration(client):
    # Reject relative traversal
    r1 = client.post(
        "/api/v1/artifacts", json={"relative_path": "../secret.txt", "format": "fastq"}
    )
    assert r1.status_code == 400
    assert r1.json()["error"]["code"] == "PATH_TRAVERSAL_REJECTED"

    # Reject absolute path
    r2 = client.post("/api/v1/artifacts", json={"relative_path": "/etc/passwd", "format": "fastq"})
    assert r2.status_code == 400
    assert r2.json()["error"]["code"] == "INVALID_ARTIFACT_PATH"

    # Reject symlink escaping data_root
    r3 = client.post("/api/v1/artifacts", json={"relative_path": "escape.fastq", "format": "fastq"})
    assert r3.status_code == 400
    assert r3.json()["error"]["code"] == "PATH_TRAVERSAL_REJECTED"

    # Accept valid file inside data_root
    ok = client.post("/api/v1/artifacts", json={"relative_path": "tiny.fastq", "format": "fastq"})
    assert ok.status_code == 201
    body = ok.json()
    assert body["original_filename"] == "tiny.fastq"
    assert len(body["sha256"]) == 64


def test_run_lifecycle_sse_cursor_and_schema_conformance(client):
    schema = _load_event_schema()

    p = client.post("/api/v1/projects", json={"name": "Contract-Test-Project"}).json()
    s = client.post(
        f"/api/v1/projects/{p['id']}/samples",
        json={"sample_code": "S-001", "source_type": "mock_community"},
    ).json()
    art = client.post(
        "/api/v1/artifacts", json={"relative_path": "tiny.fastq", "format": "fastq"}
    ).json()

    run_resp = client.post(
        "/api/v1/runs",
        json={
            "sample_id": s["id"],
            "run_code": "R-001",
            "source_mode": "simulated_replay",
            "input_artifact_id": art["id"],
            "input_format": "fastq",
        },
    )
    assert run_resp.status_code == 201
    run_id = run_resp.json()["id"]

    replay_resp = client.post(
        f"/api/v1/runs/{run_id}/replay",
        json={"batch_size_reads": 250, "replay_speed_factor": 5},
    )
    assert replay_resp.status_code == 200
    assert replay_resp.json()["status"] == "running"

    # Manifest includes linked artifact and replay settings
    manifest = client.get(f"/api/v1/runs/{run_id}/manifest").json()
    assert len(manifest["artifacts"]) == 1
    assert manifest["replay_settings"]["batch_size_reads"] == 250

    # SSE stream from sequence 0 returns events + heartbeat, conforming to JSON schema
    sse_full = client.get(f"/api/v1/runs/{run_id}/events?once=true")
    assert sse_full.status_code == 200
    assert "text/event-stream" in sse_full.headers["content-type"]
    text = sse_full.text
    assert ": heartbeat" in text
    assert "event: run.created" in text
    assert "event: run.replay_started" in text

    data_lines = [line[6:] for line in text.splitlines() if line.startswith("data: ")]
    assert len(data_lines) >= 2
    for raw in data_lines:
        jsonschema.validate(instance=json.loads(raw), schema=schema)

    # Reconnect with Last-Event-ID: 1 skips sequence 1
    sse_resume = client.get(
        f"/api/v1/runs/{run_id}/events?once=true",
        headers={"Last-Event-ID": "1"},
    )
    resumed_lines = [line[6:] for line in sse_resume.text.splitlines() if line.startswith("data: ")]
    assert len(resumed_lines) >= 1
    assert json.loads(resumed_lines[0])["sequence"] == 2


def test_error_envelope_and_analysis_availability(client):
    # 404 error envelope
    r404 = client.get(f"/api/v1/runs/{uuid.uuid4()}")
    assert r404.status_code == 404
    err = r404.json()["error"]
    assert err["code"] == "RUN_NOT_FOUND"
    assert "correlation_id" in err

    # 422 validation error envelope
    r422 = client.post("/api/v1/runs", json={"run_code": "missing-sample-id"})
    assert r422.status_code == 422
    assert r422.json()["error"]["code"] == "VALIDATION_ERROR"

    # Analysis availability returns explicit not_configured
    p = client.post("/api/v1/projects", json={"name": "Avail-Proj"}).json()
    s = client.post(
        f"/api/v1/projects/{p['id']}/samples",
        json={"sample_code": "S-AVAIL", "source_type": "wastewater"},
    ).json()
    tax = client.get(f"/api/v1/samples/{s['id']}/taxonomy")
    assert tax.status_code == 200
    assert tax.json()["status"] in ("not_configured", "tool_unavailable")
