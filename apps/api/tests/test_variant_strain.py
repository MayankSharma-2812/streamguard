"""Synthetic mock-mixture and sensitivity tests for variant observation and strain boundaries.

All observations in this file are SYNTHETIC_MOCK_MIXTURE (DEMO / SIMULATED)
with known ground-truth allele frequencies to test depth/error sensitivity.
"""

import uuid
from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from app.adapters.strain import StrainyAdapter
from app.db.base import Base
from app.db.session import get_db
from app.main import create_app
from app.models.entities import Project, Sample, SequencingRun
from app.services.variants import (
    PileupObservationInput,
    VariantObservationConfig,
    evaluate_variant_observation,
    persist_variant_observations,
)


@pytest.fixture()
def variant_env(tmp_path: Path) -> Iterator[tuple[Session, TestClient]]:
    engine = create_engine(f"sqlite:///{tmp_path / 'variants.db'}")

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


def test_controlled_mock_mixture_and_depth_error_sensitivity() -> None:
    """SYNTHETIC_MOCK_MIXTURE: 70%/30% truth + depth & sequencing-error sensitivity."""
    cfg = VariantObservationConfig()

    # 1. Known truth 70%/30% at adequate depth (40x, 12 alt, balanced strands, high Q) -> PASS
    callable_obs = PileupObservationInput(
        reference_accession="NZ_MOCK_CHR1",
        reference_version="1.0",
        position=1050,
        ref_allele="A",
        alt_allele="G",
        depth=40,
        ref_count=28,
        alt_count=12,
        mean_base_quality=21.0,
        mean_mapping_quality=58.0,
        forward_alt_count=6,
        reverse_alt_count=6,
        read_ids=[f"mock_r{i}" for i in range(12)],
        linked_positions=[1050, 1420],
    )
    ev_pass = evaluate_variant_observation(callable_obs, cfg)
    assert ev_pass.callability_status == "callable"
    assert ev_pass.filter_status == "PASS"
    assert ev_pass.allele_frequency == 0.3
    assert ev_pass.phasing_linkage_json["second_strain_inferred"] is False
    assert ev_pass.phasing_linkage_json["host_linkage_status"] == "unlinked"
    assert ev_pass.phasing_linkage_json["linkage_status"] == "read_linked"

    # 2. Depth = 0 -> uncallable, allele_frequency = None
    zero_obs = PileupObservationInput(
        reference_accession="NZ_MOCK_CHR1",
        reference_version="1.0",
        position=1100,
        ref_allele="C",
        alt_allele="T",
        depth=0,
        ref_count=0,
        alt_count=0,
    )
    ev_zero = evaluate_variant_observation(zero_obs, cfg)
    assert ev_zero.callability_status == "uncallable"
    assert ev_zero.filter_status == "UNCALLABLE"
    assert ev_zero.allele_frequency is None

    # 3. Low depth (4x < min_depth=10) -> inconclusive LOW_DEPTH
    low_depth_obs = PileupObservationInput(
        reference_accession="NZ_MOCK_CHR1",
        reference_version="1.0",
        position=1150,
        ref_allele="G",
        alt_allele="A",
        depth=4,
        ref_count=2,
        alt_count=2,
        mean_base_quality=20.0,
        mean_mapping_quality=50.0,
        forward_alt_count=1,
        reverse_alt_count=1,
    )
    ev_low = evaluate_variant_observation(low_depth_obs, cfg)
    assert ev_low.callability_status == "low_depth"
    assert ev_low.filter_status == "LOW_DEPTH"
    assert "inconclusive" in ev_low.uncertainty_note.lower()

    # 4. Sequencing error sensitivity (mean BQ 6.0 < 12.0) -> LOW_QUAL
    err_obs = PileupObservationInput(
        reference_accession="NZ_MOCK_CHR1",
        reference_version="1.0",
        position=1200,
        ref_allele="T",
        alt_allele="C",
        depth=30,
        ref_count=25,
        alt_count=5,
        mean_base_quality=6.0,
        mean_mapping_quality=50.0,
        forward_alt_count=2,
        reverse_alt_count=3,
    )
    ev_err = evaluate_variant_observation(err_obs, cfg)
    assert ev_err.filter_status == "LOW_QUAL"
    assert "sequencing error" in ev_err.uncertainty_note.lower()

    # 5. Strand bias (5 forward, 0 reverse) -> STRAND_BIAS
    strand_obs = PileupObservationInput(
        reference_accession="NZ_MOCK_CHR1",
        reference_version="1.0",
        position=1250,
        ref_allele="A",
        alt_allele="T",
        depth=30,
        ref_count=25,
        alt_count=5,
        mean_base_quality=20.0,
        mean_mapping_quality=50.0,
        forward_alt_count=5,
        reverse_alt_count=0,
    )
    ev_strand = evaluate_variant_observation(strand_obs, cfg)
    assert ev_strand.filter_status == "STRAND_BIAS"


def test_strainy_rejects_raw_reads_and_reports_unavailable(tmp_path: Path) -> None:
    adapter = StrainyAdapter(binary_path="nonexistent-strainy-bin")
    for raw_fmt in ("fastq", "bam", "pod5"):
        with pytest.raises(ValueError, match="requires a de novo metagenomic assembly"):
            adapter.run_refinement(tmp_path / f"reads.{raw_fmt}", raw_fmt)

    out = adapter.run_refinement(tmp_path / "assembly.gfa", "gfa")
    assert out.status == "tool_unavailable"
    assert out.caveats["requires_de_novo_assembly"] is True


def test_variant_persistence_idempotency_and_api_endpoints(
    variant_env: tuple[Session, TestClient],
) -> None:
    db, client = variant_env
    suffix = uuid.uuid4().hex[:8]
    proj = Project(name=f"var-proj-{suffix}", description="SYNTHETIC_MOCK_MIXTURE")
    db.add(proj)
    db.flush()
    sample = Sample(
        project_id=proj.id, sample_code=f"var-sample-{suffix}", source_type="wastewater"
    )
    db.add(sample)
    db.flush()
    run = SequencingRun(
        sample_id=sample.id,
        run_code=f"var-run-{suffix}",
        source_mode="simulated_replay",
        input_format="fastq",
        pipeline_profile_id="ont-screening-v1",
        status="running",
    )
    db.add(run)
    db.commit()

    obs = [
        PileupObservationInput(
            reference_accession="NZ_MOCK_CHR1",
            reference_version="1.0",
            position=500,
            ref_allele="A",
            alt_allele="G",
            depth=40,
            ref_count=28,
            alt_count=12,
            mean_base_quality=20.0,
            mean_mapping_quality=55.0,
            forward_alt_count=6,
            reverse_alt_count=6,
            read_ids=["r1", "r2"],
        )
    ]
    rows1 = persist_variant_observations(
        db, run_id=run.id, sample_id=sample.id, batch_id=None, observations=obs
    )
    rows2 = persist_variant_observations(
        db, run_id=run.id, sample_id=sample.id, batch_id=None, observations=obs
    )
    assert len(rows1) == 1
    assert rows1[0].id == rows2[0].id

    v_resp = client.get(f"/api/v1/samples/{sample.id}/variants")
    assert v_resp.status_code == 200
    v_body = v_resp.json()
    assert v_body["status"] == "available"
    assert len(v_body["variants"]) == 1
    assert v_body["variants"][0]["allele_frequency"] == 0.3

    s_resp = client.get(f"/api/v1/samples/{sample.id}/strain-estimates")
    assert s_resp.status_code == 200
    assert s_resp.json()["refinement_mode"] == "offline_assembly_only"
    assert s_resp.json()["status"] in ("tool_unavailable", "not_configured")

    tools_resp = client.get("/api/v1/references/tools")
    assert tools_resp.status_code == 200
    tool_names = {t["name"] for t in tools_resp.json()}
    assert {"flye", "strainy", "minimap2", "kraken2"}.issubset(tool_names)
