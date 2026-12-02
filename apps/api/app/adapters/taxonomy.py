import shutil
import subprocess
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Literal, Protocol

AdapterStatus = Literal["completed", "tool_unavailable", "not_configured", "failed", "timed_out"]
SupportedRank = Literal["species", "genus", "family", "higher_rank", "unclassified"]


@dataclass(frozen=True)
class TaxonCount:
    taxon_id: str
    taxon_name: str
    supported_rank: SupportedRank
    read_count: int
    ambiguity_note: str


@dataclass(frozen=True)
class TaxonomyAdapterResult:
    status: AdapterStatus
    tool_name: str
    tool_version: str
    database_release: str
    database_checksum: str
    classified_reads: int
    unclassified_reads: int
    ambiguous_reads: int
    taxa: tuple[TaxonCount, ...]
    stdout: str
    stderr: str
    elapsed_ms: int
    reason: str


class TaxonomyAdapter(Protocol):
    tool_name: str

    def check_availability(self) -> tuple[AdapterStatus, str, str]: ...
    def classify_batch(self, batch_path: Path, work_dir: Path) -> TaxonomyAdapterResult: ...


_RANK_MAP: dict[str, SupportedRank] = {
    "S": "species",
    "G": "genus",
    "F": "family",
    "U": "unclassified",
}


def parse_kraken2_report(report_text: str) -> tuple[int, int, int, tuple[TaxonCount, ...]]:
    """Parse Kraken2 --report output into classified, unclassified, ambiguous, and taxon counts."""
    unclassified = 0
    classified = 0
    ambiguous = 0
    taxa: list[TaxonCount] = []

    for line in report_text.splitlines():
        if not line.strip():
            continue
        parts = line.split("\t")
        if len(parts) < 6:
            continue
        taxon_reads = int(parts[2].strip())
        rank_code = parts[3].strip()
        taxid = parts[4].strip()
        name = parts[5].strip()

        if taxon_reads <= 0:
            continue

        if rank_code == "U" or taxid == "0":
            unclassified += taxon_reads
            taxa.append(
                TaxonCount(
                    taxon_id=taxid,
                    taxon_name=name or "unclassified",
                    supported_rank="unclassified",
                    read_count=taxon_reads,
                    ambiguity_note="No database k-mer match above LCA threshold",
                )
            )
            continue

        classified += taxon_reads
        base_rank = rank_code[0] if rank_code else "R"
        mapped_rank = _RANK_MAP.get(base_rank, "higher_rank")
        if mapped_rank in ("higher_rank", "family", "genus"):
            ambiguous += taxon_reads
            note = f"LCA resolved at {mapped_rank} ({rank_code}); finer rank not supported"
        else:
            note = f"Direct {mapped_rank} ({rank_code}) k-mer assignment"

        taxa.append(
            TaxonCount(
                taxon_id=taxid,
                taxon_name=name,
                supported_rank=mapped_rank,
                read_count=taxon_reads,
                ambiguity_note=note,
            )
        )

    return classified, unclassified, ambiguous, tuple(taxa)


class Kraken2Adapter:
    """Modular Kraken2 adapter with explicit availability, timeout, and provenance capture."""

    tool_name = "kraken2"

    def __init__(
        self,
        *,
        binary_path: str = "kraken2",
        db_path: Path | None = None,
        database_release: str = "not_configured",
        database_checksum: str = "none",
        timeout_seconds: int = 60,
    ) -> None:
        self.binary_path = binary_path
        self.db_path = db_path
        self.database_release = database_release
        self.database_checksum = database_checksum
        self.timeout_seconds = timeout_seconds

    def check_availability(self) -> tuple[AdapterStatus, str, str]:
        exe = shutil.which(self.binary_path)
        if exe is None:
            return ("tool_unavailable", "not installed", "kraken2 binary not found in PATH")
        if self.db_path is None or not self.db_path.exists():
            return (
                "not_configured",
                self._read_version(exe),
                "Kraken2 database path is not configured or missing",
            )
        return ("completed", self._read_version(exe), "Available")

    def _read_version(self, exe: str) -> str:
        try:
            proc = subprocess.run(
                [exe, "--version"],
                capture_output=True,
                text=True,
                timeout=5,
                check=False,
            )
            first = (proc.stdout or proc.stderr or "").splitlines()
            return first[0].strip()[:64] if first else "unknown"
        except Exception:
            return "unknown"

    def classify_batch(self, batch_path: Path, work_dir: Path) -> TaxonomyAdapterResult:
        started = time.monotonic()
        status_check, version, reason = self.check_availability()
        if status_check != "completed" or self.db_path is None:
            return TaxonomyAdapterResult(
                status=status_check,
                tool_name=self.tool_name,
                tool_version=version,
                database_release=self.database_release,
                database_checksum=self.database_checksum,
                classified_reads=0,
                unclassified_reads=0,
                ambiguous_reads=0,
                taxa=(),
                stdout="",
                stderr="",
                elapsed_ms=max(1, int((time.monotonic() - started) * 1000)),
                reason=reason,
            )

        exe = shutil.which(self.binary_path)
        assert exe is not None
        work_dir.mkdir(parents=True, exist_ok=True)
        report_path = work_dir / "kraken2.report.tsv"
        output_path = work_dir / "kraken2.reads.tsv"

        cmd = [
            exe,
            "--db",
            str(self.db_path),
            "--report",
            str(report_path),
            "--output",
            str(output_path),
            str(batch_path),
        ]
        try:
            proc = subprocess.run(
                cmd,
                capture_output=True,
                text=True,
                timeout=self.timeout_seconds,
                check=False,
            )
        except subprocess.TimeoutExpired as exc:
            return TaxonomyAdapterResult(
                status="timed_out",
                tool_name=self.tool_name,
                tool_version=version,
                database_release=self.database_release,
                database_checksum=self.database_checksum,
                classified_reads=0,
                unclassified_reads=0,
                ambiguous_reads=0,
                taxa=(),
                stdout=str(exc.stdout or ""),
                stderr=str(exc.stderr or ""),
                elapsed_ms=max(1, int((time.monotonic() - started) * 1000)),
                reason=f"Kraken2 timed out after {self.timeout_seconds}s",
            )

        elapsed_ms = max(1, int((time.monotonic() - started) * 1000))
        if proc.returncode != 0 or not report_path.is_file():
            return TaxonomyAdapterResult(
                status="failed",
                tool_name=self.tool_name,
                tool_version=version,
                database_release=self.database_release,
                database_checksum=self.database_checksum,
                classified_reads=0,
                unclassified_reads=0,
                ambiguous_reads=0,
                taxa=(),
                stdout=proc.stdout,
                stderr=proc.stderr,
                elapsed_ms=elapsed_ms,
                reason=f"Kraken2 exited with code {proc.returncode}",
            )

        classified, unclassified, ambiguous, taxa = parse_kraken2_report(
            report_path.read_text(encoding="utf-8")
        )
        return TaxonomyAdapterResult(
            status="completed",
            tool_name=self.tool_name,
            tool_version=version,
            database_release=self.database_release,
            database_checksum=self.database_checksum,
            classified_reads=classified,
            unclassified_reads=unclassified,
            ambiguous_reads=ambiguous,
            taxa=taxa,
            stdout=proc.stdout,
            stderr=proc.stderr,
            elapsed_ms=elapsed_ms,
            reason="Completed",
        )
