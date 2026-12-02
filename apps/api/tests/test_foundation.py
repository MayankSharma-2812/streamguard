import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import sessionmaker

from app.db.base import Base
from app.db.session import get_db
from app.main import create_app
from app.repositories.research import ResearchRepository


@pytest.fixture()
def db_session(tmp_path):
    db_file = tmp_path / "test_streamguard.db"
    engine = create_engine(f"sqlite:///{db_file}")

    @event.listens_for(engine, "connect")
    def _enable_sqlite_fks(dbapi_conn, _conn_record):
        cursor = dbapi_conn.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    Base.metadata.create_all(engine)
    TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    session = TestingSession()
    try:
        yield session
    finally:
        session.close()
        engine.dispose()


@pytest.fixture()
def client(db_session):
    app = create_app()

    def _override_db():
        yield db_session

    app.dependency_overrides[get_db] = _override_db
    with TestClient(app) as test_client:
        yield test_client


def test_health_endpoint(client):
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"


def test_project_and_sample_crud_and_constraints(client):
    # Create project
    p1 = client.post("/api/v1/projects", json={"name": "Wastewater-Pilot", "description": "Test"})
    assert p1.status_code == 201
    project_id = p1.json()["id"]

    # Duplicate project name -> 409
    dup = client.post("/api/v1/projects", json={"name": "Wastewater-Pilot"})
    assert dup.status_code == 409

    # Create sample under project
    s1 = client.post(
        f"/api/v1/projects/{project_id}/samples",
        json={"sample_code": "WW-01", "source_type": "wastewater", "location_label": "Region B"},
    )
    assert s1.status_code == 201
    assert s1.json()["sample_code"] == "WW-01"

    # Duplicate sample_code in same project -> 409
    dup_s = client.post(
        f"/api/v1/projects/{project_id}/samples",
        json={"sample_code": "WW-01", "source_type": "wastewater"},
    )
    assert dup_s.status_code == 409

    # Invalid project_id -> 404
    missing = client.post(
        f"/api/v1/projects/{uuid.uuid4()}/samples",
        json={"sample_code": "WW-99", "source_type": "wastewater"},
    )
    assert missing.status_code == 404


def test_read_batch_unique_constraints_and_fk_enforcement(db_session):
    repo = ResearchRepository(db_session)
    project = repo.create_project(name="Mock-Community")
    sample = repo.create_sample(
        project_id=project.id, sample_code="ZYMO-01", source_type="mock_community"
    )
    run = repo.create_run(
        sample_id=sample.id,
        run_code="RUN-01",
        source_mode="simulated_replay",
        input_format="fastq",
        pipeline_profile_id="mvp-fastq-replay-v1",
    )

    repo.create_read_batch(
        run_id=run.id,
        ordinal=1,
        batch_checksum="abc123",
        read_count=250,
        first_read_index=1,
        last_read_index=250,
        artifact_uri="artifacts/b1.fastq",
    )

    # Duplicate (run_id, ordinal) must fail
    with pytest.raises(IntegrityError):
        repo.create_read_batch(
            run_id=run.id,
            ordinal=1,
            batch_checksum="def456",
            read_count=250,
            first_read_index=1,
            last_read_index=250,
            artifact_uri="artifacts/b1_dup.fastq",
        )
    db_session.rollback()

    # Invalid run_id foreign key must fail
    with pytest.raises(IntegrityError):
        repo.create_read_batch(
            run_id=uuid.uuid4(),
            ordinal=2,
            batch_checksum="xyz789",
            read_count=250,
            first_read_index=251,
            last_read_index=500,
            artifact_uri="artifacts/bad.fastq",
        )
    db_session.rollback()
