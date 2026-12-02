import hashlib
import json
import statistics
from dataclasses import dataclass
from pathlib import Path

from app.services.fastq import iter_fastq_records


@dataclass(frozen=True)
class QcProfile:
    """Explicit, versioned QC filtering and summary profile."""

    profile_version: str = "qc-default-v1"
    min_length_bp: int = 100
    min_mean_q: float = 7.0
    max_ambiguous_rate: float = 0.10

    @property
    def config_hash(self) -> str:
        payload = json.dumps(
            {
                "profile_version": self.profile_version,
                "min_length_bp": self.min_length_bp,
                "min_mean_q": self.min_mean_q,
                "max_ambiguous_rate": self.max_ambiguous_rate,
            },
            sort_keys=True,
        ).encode("utf-8")
        return hashlib.sha256(payload).hexdigest()


DEFAULT_QC_PROFILE = QcProfile()


@dataclass(frozen=True)
class QcMetrics:
    total_reads: int
    accepted_reads: int
    rejected_reads: int
    min_length: int | None
    max_length: int | None
    mean_length: float | None
    median_length: float | None
    mean_q_score: float | None
    median_q_score: float | None
    ambiguous_base_rate: float | None
    length_histogram: dict[str, int]
    rejection_reasons: dict[str, int]


def _length_bucket(length: int) -> str:
    if length < 100:
        return "<100"
    if length < 1000:
        return "100-999"
    if length < 5000:
        return "1000-4999"
    return ">=5000"


def compute_batch_qc(batch_path: Path, profile: QcProfile = DEFAULT_QC_PROFILE) -> QcMetrics:
    """Compute deterministic QC metrics for a FASTQ batch without storing raw reads."""
    lengths: list[int] = []
    mean_qs: list[float] = []
    total_bases = 0
    total_ambiguous = 0
    accepted = 0
    rejected = 0
    histogram: dict[str, int] = {"<100": 0, "100-999": 0, "1000-4999": 0, ">=5000": 0}
    reasons: dict[str, int] = {}

    for rec in iter_fastq_records(batch_path):
        seq_len = len(rec.sequence)
        lengths.append(seq_len)
        histogram[_length_bucket(seq_len)] += 1

        total_bases += seq_len
        n_count = rec.sequence.upper().count("N")
        total_ambiguous += n_count
        ambig_rate = (n_count / seq_len) if seq_len > 0 else 1.0

        read_q = sum(ord(ch) - 33 for ch in rec.quality) / len(rec.quality) if rec.quality else 0.0
        mean_qs.append(read_q)

        fail_reason: str | None = None
        if seq_len < profile.min_length_bp:
            fail_reason = "TOO_SHORT"
        elif read_q < profile.min_mean_q:
            fail_reason = "LOW_MEAN_Q"
        elif ambig_rate > profile.max_ambiguous_rate:
            fail_reason = "HIGH_AMBIGUOUS_RATE"

        if fail_reason is None:
            accepted += 1
        else:
            rejected += 1
            reasons[fail_reason] = reasons.get(fail_reason, 0) + 1

    total = len(lengths)
    if total == 0:
        return QcMetrics(
            total_reads=0,
            accepted_reads=0,
            rejected_reads=0,
            min_length=None,
            max_length=None,
            mean_length=None,
            median_length=None,
            mean_q_score=None,
            median_q_score=None,
            ambiguous_base_rate=None,
            length_histogram=histogram,
            rejection_reasons=reasons,
        )

    return QcMetrics(
        total_reads=total,
        accepted_reads=accepted,
        rejected_reads=rejected,
        min_length=min(lengths),
        max_length=max(lengths),
        mean_length=round(statistics.mean(lengths), 2),
        median_length=round(float(statistics.median(lengths)), 2),
        mean_q_score=round(statistics.mean(mean_qs), 2),
        median_q_score=round(float(statistics.median(mean_qs)), 2),
        ambiguous_base_rate=round(total_ambiguous / total_bases, 6) if total_bases > 0 else 0.0,
        length_histogram=histogram,
        rejection_reasons=reasons,
    )
