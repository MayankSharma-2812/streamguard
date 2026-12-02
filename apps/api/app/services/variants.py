import uuid
from dataclasses import dataclass, field
from typing import Any, Literal

from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.entities import VariantObservation

CallabilityStatus = Literal["callable", "low_depth", "uncallable", "ambiguous_mapping"]
FilterStatus = Literal[
    "PASS",
    "LOW_DEPTH",
    "LOW_QUAL",
    "LOW_ALT_SUPPORT",
    "STRAND_BIAS",
    "UNCALLABLE",
]


class VariantObservationConfig(BaseModel):
    """Explicit configuration for per-position variant observation (unvalidated defaults)."""

    config_version: str = "variant-obs-v1-unvalidated"
    min_depth: int = Field(default=10, ge=1)
    min_alt_count: int = Field(default=3, ge=1)
    min_mean_bq: float = Field(default=12.0, ge=0.0)
    min_mean_mq: float = Field(default=20.0, ge=0.0)
    min_strand_support: int = Field(default=1, ge=0)


@dataclass(frozen=True)
class PileupObservationInput:
    reference_accession: str
    reference_version: str
    position: int
    ref_allele: str
    alt_allele: str
    depth: int
    ref_count: int
    alt_count: int
    mean_base_quality: float | None = None
    mean_mapping_quality: float | None = None
    forward_alt_count: int = 0
    reverse_alt_count: int = 0
    read_ids: list[str] = field(default_factory=list)
    linked_positions: list[int] = field(default_factory=list)
    tool_name: str = "pileup-observer"
    tool_version: str = "0.1.0"


@dataclass(frozen=True)
class EvaluatedVariant:
    callability_status: CallabilityStatus
    filter_status: FilterStatus
    allele_frequency: float | None
    phasing_linkage_json: dict[str, Any]
    uncertainty_note: str


def evaluate_variant_observation(
    obs: PileupObservationInput,
    cfg: VariantObservationConfig | None = None,
) -> EvaluatedVariant:
    """Evaluate a single reference position with explicit callability and uncertainty.

    Never infers a second strain or host linkage from allele frequency alone.
    """
    config = cfg or VariantObservationConfig()
    linkage_status = "read_linked" if obs.linked_positions else "unphased"
    phasing_json: dict[str, Any] = {
        "linkage_status": linkage_status,
        "linked_positions": sorted(set(obs.linked_positions)),
        "second_strain_inferred": False,
        "host_linkage_status": "unlinked",
        "config_version": config.config_version,
    }

    if obs.depth <= 0:
        return EvaluatedVariant(
            callability_status="uncallable",
            filter_status="UNCALLABLE",
            allele_frequency=None,
            phasing_linkage_json=phasing_json,
            uncertainty_note="Zero aligned read depth; position is uncallable.",
        )

    af = round(obs.alt_count / obs.depth, 4)

    if obs.depth < config.min_depth:
        return EvaluatedVariant(
            callability_status="low_depth",
            filter_status="LOW_DEPTH",
            allele_frequency=af,
            phasing_linkage_json=phasing_json,
            uncertainty_note=(
                f"Depth {obs.depth} < min_depth {config.min_depth}; inconclusive — "
                "cannot distinguish sequencing error from a true variant."
            ),
        )

    if obs.mean_mapping_quality is not None and obs.mean_mapping_quality < config.min_mean_mq:
        return EvaluatedVariant(
            callability_status="ambiguous_mapping",
            filter_status="LOW_QUAL",
            allele_frequency=af,
            phasing_linkage_json=phasing_json,
            uncertainty_note=(
                f"Mean mapping quality {obs.mean_mapping_quality:.1f} < {config.min_mean_mq}; "
                "mapping ambiguity precludes confident variant calling."
            ),
        )

    if obs.mean_base_quality is not None and obs.mean_base_quality < config.min_mean_bq:
        return EvaluatedVariant(
            callability_status="callable",
            filter_status="LOW_QUAL",
            allele_frequency=af,
            phasing_linkage_json=phasing_json,
            uncertainty_note=(
                f"Mean base quality {obs.mean_base_quality:.1f} < {config.min_mean_bq}; "
                "elevated sequencing error risk."
            ),
        )

    if obs.alt_count < config.min_alt_count:
        return EvaluatedVariant(
            callability_status="callable",
            filter_status="LOW_ALT_SUPPORT",
            allele_frequency=af,
            phasing_linkage_json=phasing_json,
            uncertainty_note=(
                f"Alternate read count {obs.alt_count} < min_alt_count {config.min_alt_count}; "
                "insufficient support to distinguish from sequencing noise."
            ),
        )

    if (
        obs.forward_alt_count < config.min_strand_support
        or obs.reverse_alt_count < config.min_strand_support
    ):
        return EvaluatedVariant(
            callability_status="callable",
            filter_status="STRAND_BIAS",
            allele_frequency=af,
            phasing_linkage_json=phasing_json,
            uncertainty_note=(
                "Alternate allele lacks balanced forward/reverse strand support "
                "(potential strand-specific sequencing artifact)."
            ),
        )

    return EvaluatedVariant(
        callability_status="callable",
        filter_status="PASS",
        allele_frequency=af,
        phasing_linkage_json=phasing_json,
        uncertainty_note=(
            "Observed allele frequency is a candidate signal only; does not independently "
            "prove multiple strains or host linkage."
        ),
    )


def persist_variant_observations(
    db: Session,
    *,
    run_id: uuid.UUID,
    sample_id: uuid.UUID,
    batch_id: uuid.UUID | None,
    observations: list[PileupObservationInput],
    cfg: VariantObservationConfig | None = None,
) -> list[VariantObservation]:
    """Idempotently persist evaluated per-position variant observations."""
    config = cfg or VariantObservationConfig()
    persisted: list[VariantObservation] = []

    for obs in observations:
        batch_part = str(batch_id) if batch_id else "run"
        idem_key = (
            f"{run_id}:{sample_id}:{batch_part}:{obs.reference_accession}:"
            f"{obs.position}:{obs.ref_allele}>{obs.alt_allele}:{config.config_version}"
        )
        existing = db.scalar(
            select(VariantObservation).where(VariantObservation.idempotency_key == idem_key)
        )
        if existing is not None:
            persisted.append(existing)
            continue

        ev = evaluate_variant_observation(obs, config)
        row = VariantObservation(
            run_id=run_id,
            sample_id=sample_id,
            batch_id=batch_id,
            idempotency_key=idem_key,
            reference_accession=obs.reference_accession,
            reference_version=obs.reference_version,
            position=obs.position,
            ref_allele=obs.ref_allele,
            alt_allele=obs.alt_allele,
            depth=obs.depth,
            ref_count=obs.ref_count,
            alt_count=obs.alt_count,
            allele_frequency=ev.allele_frequency,
            mean_base_quality=obs.mean_base_quality,
            mean_mapping_quality=obs.mean_mapping_quality,
            forward_alt_count=obs.forward_alt_count,
            reverse_alt_count=obs.reverse_alt_count,
            read_ids_json=obs.read_ids,
            phasing_linkage_json=ev.phasing_linkage_json,
            callability_status=ev.callability_status,
            filter_status=ev.filter_status,
            uncertainty_note=ev.uncertainty_note,
            tool_name=obs.tool_name,
            tool_version=obs.tool_version,
        )
        db.add(row)
        db.flush()
        persisted.append(row)

    db.commit()
    for r in persisted:
        db.refresh(r)
    return persisted
