import hashlib
import json
from dataclasses import dataclass


@dataclass(frozen=True)
class AmrCatalogEntry:
    accession: str
    gene_name: str
    resistance_class: str
    mechanism: str
    reference_length_bp: int
    license_note: str


@dataclass(frozen=True)
class AmrReferenceCatalog:
    release: str
    provenance_note: str
    entries: dict[str, AmrCatalogEntry]

    @property
    def checksum(self) -> str:
        payload = json.dumps(
            {
                "release": self.release,
                "entries": {
                    k: {
                        "accession": v.accession,
                        "gene_name": v.gene_name,
                        "resistance_class": v.resistance_class,
                        "reference_length_bp": v.reference_length_bp,
                    }
                    for k, v in sorted(self.entries.items())
                },
            },
            sort_keys=True,
        ).encode("utf-8")
        return hashlib.sha256(payload).hexdigest()


def build_test_amr_catalog() -> AmrReferenceCatalog:
    """Return a tiny, non-sensitive AMR reference catalog for unit/integration testing."""
    entries = {
        "NG_048935.1": AmrCatalogEntry(
            accession="NG_048935.1",
            gene_name="blaCTX-M-15",
            resistance_class="Beta-lactam",
            mechanism="Antibiotic inactivation (ESBL)",
            reference_length_bp=876,
            license_note="NCBI Reference Gene Catalog (public domain)",
        ),
        "NG_048936.1": AmrCatalogEntry(
            accession="NG_048936.1",
            gene_name="blaCTX-M-14",
            resistance_class="Beta-lactam",
            mechanism="Antibiotic inactivation (ESBL)",
            reference_length_bp=876,
            license_note="NCBI Reference Gene Catalog (public domain)",
        ),
        "NG_048109.1": AmrCatalogEntry(
            accession="NG_048109.1",
            gene_name="sul1",
            resistance_class="Sulfonamide",
            mechanism="Antibiotic target replacement",
            reference_length_bp=840,
            license_note="NCBI Reference Gene Catalog (public domain)",
        ),
    }
    return AmrReferenceCatalog(
        release="test-amr-catalog-v1",
        provenance_note="Small synthetic/NCBI metadata catalog for StreamGuard adapter tests",
        entries=entries,
    )
