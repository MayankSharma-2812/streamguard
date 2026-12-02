import shutil
import subprocess
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Literal, Protocol

from app.adapters.amr_catalog import AmrReferenceCatalog

AmrAdapterStatus = Literal["completed", "tool_unavailable", "not_configured", "failed", "timed_out"]


@dataclass(frozen=True)
class AmrAggregatedFinding:
    accession: str
    gene_name: str
    resistance_class: str
    mechanism: str
    evidence_state: Literal["observed", "candidate"]
    evidence_level: Literal["read"]
    host_linkage_status: Literal["unlinked"]
    identity_pct: float
    aligned_coverage_pct: float
    alignment_length_bp: int
    supporting_reads: int
    mean_mapq: float
    ambiguity_flag: bool
    ambiguity_note: str
    supporting_read_ids: tuple[str, ...]


@dataclass(frozen=True)
class AmrAlignmentResult:
    status: AmrAdapterStatus
    tool_name: str
    tool_version: str
    database_release: str
    database_checksum: str
    findings: tuple[AmrAggregatedFinding, ...]
    paf_output: str
    stdout: str
    stderr: str
    elapsed_ms: int
    reason: str


class AmrAlignmentAdapter(Protocol):
    tool_name: str

    def check_availability(self) -> tuple[AmrAdapterStatus, str, str]: ...
    def align_batch(self, batch_path: Path, work_dir: Path) -> AmrAlignmentResult: ...


def _merged_breadth(intervals: list[tuple[int, int]]) -> int:
    if not intervals:
        return 0
    sorted_iv = sorted(intervals)
    total = 0
    cur_s, cur_e = sorted_iv[0]
    for s, e in sorted_iv[1:]:
        if s <= cur_e:
            cur_e = max(cur_e, e)
        else:
            total += max(0, cur_e - cur_s)
            cur_s, cur_e = s, e
    total += max(0, cur_e - cur_s)
    return total


def parse_paf_alignments(
    paf_text: str,
    catalog: AmrReferenceCatalog,
    *,
    min_identity_pct: float = 85.0,
    min_coverage_pct: float = 50.0,
    min_supporting_reads: int = 2,
    min_mapq: int = 10,
) -> tuple[AmrAggregatedFinding, ...]:
    """Parse minimap2 PAF output into deduplicated, ambiguity-aware AMR findings."""
    read_to_targets: dict[str, set[str]] = {}
    per_target_best_read: dict[str, dict[str, tuple[float, int, int, int, int]]] = {}

    for line in paf_text.splitlines():
        if not line.strip():
            continue
        cols = line.split("\t")
        if len(cols) < 12:
            continue

        qname = cols[0]
        tname = cols[5]
        if tname not in catalog.entries:
            continue

        tstart = int(cols[7])
        tend = int(cols[8])
        nmatch = int(cols[9])
        alen = int(cols[10])
        mapq = int(cols[11])
        if alen <= 0:
            continue

        identity = (nmatch / alen) * 100.0
        read_to_targets.setdefault(qname, set()).add(tname)

        target_reads = per_target_best_read.setdefault(tname, {})
        prev = target_reads.get(qname)
        if prev is None or nmatch > prev[1]:
            target_reads[qname] = (identity, nmatch, alen, tstart, tend, mapq)  # type: ignore[assignment]

    findings: list[AmrAggregatedFinding] = []
    for tname, reads_map in sorted(per_target_best_read.items()):
        entry = catalog.entries[tname]
        identities = [v[0] for v in reads_map.values()]
        alens = [v[2] for v in reads_map.values()]
        intervals = [(v[3], v[4]) for v in reads_map.values()]
        mapqs = [v[5] for v in reads_map.values()]  # type: ignore[misc]

        mean_identity = round(sum(identities) / len(identities), 2)
        breadth_bp = _merged_breadth(intervals)
        cov_pct = round(min(100.0, (breadth_bp / entry.reference_length_bp) * 100.0), 2)
        mean_mapq = round(sum(mapqs) / len(mapqs), 2)
        support = len(reads_map)

        homologs: set[str] = set()
        for qname in reads_map:
            other = read_to_targets.get(qname, set()) - {tname}
            for o in other:
                homologs.add(catalog.entries[o].gene_name)

        ambiguity_flag = len(homologs) > 0
        ambiguity_note = (
            f"Shared read alignments with homologous targets: {', '.join(sorted(homologs))}"
            if ambiguity_flag
            else "No cross-target homologous read ambiguity observed in batch"
        )

        meets_candidate = (
            support >= min_supporting_reads
            and mean_identity >= min_identity_pct
            and cov_pct >= min_coverage_pct
            and mean_mapq >= min_mapq
        )
        state: Literal["observed", "candidate"] = "candidate" if meets_candidate else "observed"

        findings.append(
            AmrAggregatedFinding(
                accession=entry.accession,
                gene_name=entry.gene_name,
                resistance_class=entry.resistance_class,
                mechanism=entry.mechanism,
                evidence_state=state,
                evidence_level="read",
                host_linkage_status="unlinked",
                identity_pct=mean_identity,
                aligned_coverage_pct=cov_pct,
                alignment_length_bp=max(alens),
                supporting_reads=support,
                mean_mapq=mean_mapq,
                ambiguity_flag=ambiguity_flag,
                ambiguity_note=ambiguity_note,
                supporting_read_ids=tuple(sorted(reads_map.keys())),
            )
        )

    return tuple(findings)


class Minimap2AmrAdapter:
    """Long-read AMR alignment adapter using minimap2 (-x map-ont)."""

    tool_name = "minimap2"

    def __init__(
        self,
        *,
        binary_path: str = "minimap2",
        reference_fasta: Path | None = None,
        catalog: AmrReferenceCatalog | None = None,
        timeout_seconds: int = 60,
    ) -> None:
        self.binary_path = binary_path
        self.reference_fasta = reference_fasta
        self.catalog = catalog
        self.timeout_seconds = timeout_seconds

    def check_availability(self) -> tuple[AmrAdapterStatus, str, str]:
        exe = shutil.which(self.binary_path)
        if exe is None:
            return ("tool_unavailable", "not installed", "minimap2 binary not found in PATH")
        if (
            self.catalog is None
            or self.reference_fasta is None
            or not self.reference_fasta.exists()
        ):
            return (
                "not_configured",
                self._read_version(exe),
                "AMR reference FASTA or catalog is not configured",
            )
        return ("completed", self._read_version(exe), "Available")

    def _read_version(self, exe: str) -> str:
        try:
            proc = subprocess.run(
                [exe, "--version"], capture_output=True, text=True, timeout=5, check=False
            )
            return (proc.stdout or proc.stderr or "unknown").strip().splitlines()[0][:64]
        except Exception:
            return "unknown"

    def align_batch(self, batch_path: Path, work_dir: Path) -> AmrAlignmentResult:
        started = time.monotonic()
        status_check, version, reason = self.check_availability()
        rel = self.catalog.release if self.catalog else "not_configured"
        chk = self.catalog.checksum if self.catalog else "none"
        if status_check != "completed" or self.reference_fasta is None or self.catalog is None:
            return AmrAlignmentResult(
                status=status_check,
                tool_name=self.tool_name,
                tool_version=version,
                database_release=rel,
                database_checksum=chk,
                findings=(),
                paf_output="",
                stdout="",
                stderr="",
                elapsed_ms=max(1, int((time.monotonic() - started) * 1000)),
                reason=reason,
            )

        exe = shutil.which(self.binary_path)
        assert exe is not None
        work_dir.mkdir(parents=True, exist_ok=True)
        cmd = [exe, "-x", "map-ont", "-c", str(self.reference_fasta), str(batch_path)]
        try:
            proc = subprocess.run(
                cmd, capture_output=True, text=True, timeout=self.timeout_seconds, check=False
            )
        except subprocess.TimeoutExpired as exc:
            return AmrAlignmentResult(
                status="timed_out",
                tool_name=self.tool_name,
                tool_version=version,
                database_release=rel,
                database_checksum=chk,
                findings=(),
                paf_output="",
                stdout=str(exc.stdout or ""),
                stderr=str(exc.stderr or ""),
                elapsed_ms=max(1, int((time.monotonic() - started) * 1000)),
                reason=f"minimap2 timed out after {self.timeout_seconds}s",
            )

        elapsed_ms = max(1, int((time.monotonic() - started) * 1000))
        if proc.returncode != 0:
            return AmrAlignmentResult(
                status="failed",
                tool_name=self.tool_name,
                tool_version=version,
                database_release=rel,
                database_checksum=chk,
                findings=(),
                paf_output="",
                stdout=proc.stdout,
                stderr=proc.stderr,
                elapsed_ms=elapsed_ms,
                reason=f"minimap2 exited with code {proc.returncode}",
            )

        findings = parse_paf_alignments(proc.stdout, self.catalog)
        return AmrAlignmentResult(
            status="completed",
            tool_name=self.tool_name,
            tool_version=version,
            database_release=rel,
            database_checksum=chk,
            findings=findings,
            paf_output=proc.stdout,
            stdout=proc.stdout,
            stderr=proc.stderr,
            elapsed_ms=elapsed_ms,
            reason="Completed",
        )
