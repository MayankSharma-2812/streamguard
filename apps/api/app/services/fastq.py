import gzip
import hashlib
from collections.abc import Iterator
from dataclasses import dataclass
from pathlib import Path
from typing import IO


class FastqParseError(Exception):
    """Raised when a FASTQ record violates structure or quality-length rules."""

    def __init__(self, reason_code: str, message: str, record_index: int) -> None:
        super().__init__(message)
        self.reason_code = reason_code
        self.message = message
        self.record_index = record_index


@dataclass(frozen=True)
class FastqRecord:
    read_id: str
    header: str
    sequence: str
    plus_line: str
    quality: str


@dataclass(frozen=True)
class FastqBatchSummary:
    ordinal: int
    first_read_index: int
    last_read_index: int
    read_count: int
    batch_checksum: str
    duplicate_read_ids: tuple[str, ...]
    raw_bytes: bytes


def _open_fastq(path: Path) -> IO[str]:
    if path.suffix == ".gz" or path.name.endswith(".fastq.gz") or path.name.endswith(".fq.gz"):
        return gzip.open(path, "rt", encoding="utf-8")
    return path.open("rt", encoding="utf-8")


def iter_fastq_records(path: Path) -> Iterator[FastqRecord]:
    """Stream FASTQ records from plain or gzipped files in bounded memory."""
    record_index = 0
    with _open_fastq(path) as handle:
        while True:
            header = handle.readline()
            if not header:
                break
            header = header.rstrip("\r\n")
            if not header:
                continue

            record_index += 1
            seq = handle.readline()
            plus = handle.readline()
            qual = handle.readline()
            if not seq or not plus or not qual:
                raise FastqParseError(
                    "TRUNCATED_RECORD",
                    f"Truncated FASTQ record at record {record_index}.",
                    record_index,
                )

            seq = seq.rstrip("\r\n")
            plus = plus.rstrip("\r\n")
            qual = qual.rstrip("\r\n")

            if not header.startswith("@") or len(header) < 2:
                raise FastqParseError(
                    "MALFORMED_HEADER",
                    f"Missing '@' header prefix at record {record_index}.",
                    record_index,
                )
            if not plus.startswith("+"):
                raise FastqParseError(
                    "MALFORMED_SEPARATOR",
                    f"Missing '+' separator line at record {record_index}.",
                    record_index,
                )
            if len(seq) != len(qual):
                raise FastqParseError(
                    "LENGTH_MISMATCH",
                    f"Sequence and quality lengths differ at record {record_index}.",
                    record_index,
                )

            read_id = header[1:].split()[0]
            yield FastqRecord(
                read_id=read_id,
                header=header,
                sequence=seq,
                plus_line=plus,
                quality=qual,
            )


def iter_fastq_batches(
    path: Path,
    batch_size_reads: int,
    start_read_index: int = 0,
    end_read_index: int | None = None,
) -> Iterator[FastqBatchSummary]:
    """Group streamed FASTQ records into deterministic, checksummed batches."""
    if batch_size_reads < 1:
        raise ValueError("batch_size_reads must be >= 1")

    seen_ids: set[str] = set()
    buf: list[FastqRecord] = []
    dups: list[str] = []
    ordinal = 0
    global_index = 0
    batch_start = 1

    def _flush() -> FastqBatchSummary:
        nonlocal ordinal, buf, dups
        ordinal += 1
        text = "".join(f"{r.header}\n{r.sequence}\n{r.plus_line}\n{r.quality}\n" for r in buf)
        raw = text.encode("utf-8")
        checksum = hashlib.sha256(raw).hexdigest()
        summary = FastqBatchSummary(
            ordinal=ordinal,
            first_read_index=batch_start,
            last_read_index=batch_start + len(buf) - 1,
            read_count=len(buf),
            batch_checksum=checksum,
            duplicate_read_ids=tuple(dups),
            raw_bytes=raw,
        )
        buf = []
        dups = []
        return summary

    for rec in iter_fastq_records(path):
        global_index += 1
        if global_index <= start_read_index:
            continue
        if end_read_index is not None and global_index > end_read_index:
            break

        if not buf:
            batch_start = global_index
        if rec.read_id in seen_ids:
            dups.append(rec.read_id)
        else:
            seen_ids.add(rec.read_id)
        buf.append(rec)

        if len(buf) >= batch_size_reads:
            yield _flush()

    if buf:
        yield _flush()
