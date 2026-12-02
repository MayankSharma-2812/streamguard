import shutil
from dataclasses import dataclass
from pathlib import Path
from typing import Literal, Protocol

ConfirmatoryInputType = Literal["contig", "genome"]


@dataclass(frozen=True)
class ConfirmatoryAmrResult:
    status: Literal["tool_unavailable", "not_configured", "completed"]
    tool_name: str
    input_type: ConfirmatoryInputType
    reason: str


class ConfirmatoryAmrAdapter(Protocol):
    tool_name: str
    supported_inputs: tuple[ConfirmatoryInputType, ...]

    def run_confirmation(self, fasta_path: Path, input_type: str) -> ConfirmatoryAmrResult: ...


class CardRgiConfirmatoryAdapter:
    """CARD RGI confirmatory adapter restricted to assembled contigs/genomes (not raw ONT FASTQ)."""

    tool_name = "card-rgi"
    supported_inputs: tuple[ConfirmatoryInputType, ...] = ("contig", "genome")

    def run_confirmation(self, fasta_path: Path, input_type: str) -> ConfirmatoryAmrResult:
        if input_type not in self.supported_inputs:
            raise ValueError(
                f"CARD RGI confirmatory adapter rejects '{input_type}'; "
                "short-read BWT mode is not validated for raw ONT FASTQ."
            )
        if shutil.which("rgi") is None:
            return ConfirmatoryAmrResult(
                status="tool_unavailable",
                tool_name=self.tool_name,
                input_type=input_type,  # type: ignore[arg-type]
                reason="rgi binary not installed; confirmatory contig/genome analysis unavailable.",
            )
        return ConfirmatoryAmrResult(
            status="not_configured",
            tool_name=self.tool_name,
            input_type=input_type,  # type: ignore[arg-type]
            reason="CARD database JSON not configured for confirmatory run.",
        )


class AmrFinderPlusConfirmatoryAdapter:
    """NCBI AMRFinderPlus adapter restricted to assembled contigs/genomes (never raw FASTQ)."""

    tool_name = "amrfinder"
    supported_inputs: tuple[ConfirmatoryInputType, ...] = ("contig", "genome")

    def run_confirmation(self, fasta_path: Path, input_type: str) -> ConfirmatoryAmrResult:
        if input_type not in self.supported_inputs:
            raise ValueError(
                f"AMRFinderPlus rejects '{input_type}'; "
                "use assembled contigs or genomes rather than raw FASTQ."
            )
        if shutil.which("amrfinder") is None:
            return ConfirmatoryAmrResult(
                status="tool_unavailable",
                tool_name=self.tool_name,
                input_type=input_type,  # type: ignore[arg-type]
                reason="amrfinder binary not installed.",
            )
        return ConfirmatoryAmrResult(
            status="not_configured",
            tool_name=self.tool_name,
            input_type=input_type,  # type: ignore[arg-type]
            reason="AMRFinderPlus database not configured.",
        )
