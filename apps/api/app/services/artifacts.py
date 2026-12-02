import hashlib
from pathlib import Path

from fastapi import status
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.models.entities import InputArtifact


def resolve_safe_data_path(data_root: Path, relative_path: str) -> Path:
    """Resolve a user-supplied relative path strictly inside data_root."""
    candidate_raw = Path(relative_path)
    if candidate_raw.is_absolute():
        raise ApiError(
            "INVALID_ARTIFACT_PATH",
            "Artifact path must be relative to the configured data root.",
            status.HTTP_400_BAD_REQUEST,
        )

    root_resolved = data_root.resolve()
    target_resolved = (root_resolved / candidate_raw).resolve()
    if not target_resolved.is_relative_to(root_resolved):
        raise ApiError(
            "PATH_TRAVERSAL_REJECTED",
            "Artifact path escapes the configured data root.",
            status.HTTP_400_BAD_REQUEST,
        )
    if not target_resolved.is_file():
        raise ApiError(
            "ARTIFACT_NOT_FOUND",
            "Artifact file was not found inside the configured data root.",
            status.HTTP_404_NOT_FOUND,
        )
    return target_resolved


def compute_sha256_and_size(path: Path, max_bytes: int) -> tuple[str, int]:
    """Stream-compute SHA-256 and enforce max upload/file size."""
    size = path.stat().st_size
    if size > max_bytes:
        raise ApiError(
            "ARTIFACT_TOO_LARGE",
            "Artifact exceeds configured maximum size.",
            status.HTTP_413_CONTENT_TOO_LARGE,
        )
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest(), size


def register_local_artifact(
    db: Session,
    data_root: Path,
    relative_path: str,
    fmt: str,
    max_upload_mb: int,
) -> InputArtifact:
    resolved = resolve_safe_data_path(data_root, relative_path)
    sha256, byte_size = compute_sha256_and_size(resolved, max_upload_mb * 1024 * 1024)
    rel_uri = str(resolved.relative_to(data_root.resolve()))

    artifact = InputArtifact(
        storage_uri=rel_uri,
        original_filename=resolved.name,
        byte_size=byte_size,
        sha256=sha256,
        format=fmt,
    )
    db.add(artifact)
    db.commit()
    db.refresh(artifact)
    return artifact
