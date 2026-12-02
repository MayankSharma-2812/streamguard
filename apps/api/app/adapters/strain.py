import shutil
import subprocess
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Literal, Protocol

StrainStatus = Literal[
    "completed",
    "inconclusive",
    "not_configured",
    "tool_unavailable",
    "failed",
]

ALLOWED_ASSEMBLY_FORMATS = {"gfa", "fasta", "contigs_fasta", "assembly_gfa"}


@dataclass(frozen=True)
class StrainRefinementOutput:
    status: StrainStatus
    tool_name: str
    tool_version: str
    haplotype_count: int | None = None
    strains: list[dict[str, Any]] = field(default_factory=list)
    caveats: dict[str, Any] = field(default_factory=dict)
    reason: str = ""


class StrainRefinementAdapter(Protocol):
    tool_name: str

    def check_availability(self) -> tuple[str, str, str]: ...

    def run_refinement(
        self,
        assembly_path: Path,
        input_format: str,
        *,
        reads_path: Path | None = None,
    ) -> StrainRefinementOutput: ...


class MetaFlyeAssemblyBoundary:
    """Boundary for offline/periodic de novo metagenomic assembly (metaFlye)."""

    tool_name = "flye"

    def __init__(self, binary_path: str = "flye") -> None:
        self.binary_path = binary_path

    def check_availability(self) -> tuple[str, str, str]:
        exe = shutil.which(self.binary_path)
        if exe is None:
            return (
                "tool_unavailable",
                "not installed",
                "flye (metaFlye) binary not found in PATH; offline assembly unavailable",
            )
        try:
            proc = subprocess.run([exe, "--version"], capture_output=True, text=True, timeout=5)
            ver = (proc.stdout or proc.stderr or "unknown").strip().splitlines()[0]
        except Exception:
            ver = "unknown"
        return (
            "available",
            ver,
            "metaFlye available for offline/periodic de novo assembly",
        )


class StrainyAdapter:
    """Offline/periodic strain haplotyping adapter for Strainy.

    Strainy requires a de novo metagenomic assembly (e.g., metaFlye GFA/FASTA)
    plus long reads for phasing. It is NOT a per-read streaming algorithm and
    explicitly rejects raw FASTQ/BAM/POD5 inputs without an assembly.
    """

    tool_name = "strainy"

    def __init__(self, binary_path: str = "strainy") -> None:
        self.binary_path = binary_path

    def check_availability(self) -> tuple[str, str, str]:
        exe = shutil.which(self.binary_path)
        if exe is None:
            return (
                "tool_unavailable",
                "not installed",
                "strainy binary not found in PATH; offline strain phasing unavailable",
            )
        try:
            proc = subprocess.run([exe, "--version"], capture_output=True, text=True, timeout=5)
            ver = (proc.stdout or proc.stderr or "unknown").strip().splitlines()[0]
        except Exception:
            ver = "unknown"
        return (
            "available",
            ver,
            "Strainy available for offline assembly-based strain phasing",
        )

    def run_refinement(
        self,
        assembly_path: Path,
        input_format: str,
        *,
        reads_path: Path | None = None,
    ) -> StrainRefinementOutput:
        fmt = input_format.lower().strip()
        if fmt not in ALLOWED_ASSEMBLY_FORMATS:
            allowed = sorted(ALLOWED_ASSEMBLY_FORMATS)
            raise ValueError(
                f"Strainy requires a de novo metagenomic assembly ({allowed}), "
                f"not '{input_format}'; it is an offline/periodic refinement stage, "
                "not a per-read streaming algorithm."
            )

        status, version, reason = self.check_availability()
        if status != "available":
            return StrainRefinementOutput(
                status="tool_unavailable",
                tool_name=self.tool_name,
                tool_version=version,
                reason=reason,
                caveats={
                    "requires_de_novo_assembly": True,
                    "reads_provided": reads_path is not None,
                },
            )

        if not assembly_path.exists():
            return StrainRefinementOutput(
                status="not_configured",
                tool_name=self.tool_name,
                tool_version=version,
                reason=f"Assembly artifact not found: {assembly_path}",
                caveats={"requires_de_novo_assembly": True},
            )

        return StrainRefinementOutput(
            status="not_configured",
            tool_name=self.tool_name,
            tool_version=version,
            reason="Offline Strainy execution requires configured reference/assembly job runner",
            caveats={"requires_de_novo_assembly": True},
        )
