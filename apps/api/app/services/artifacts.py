import hashlib
import os
import re
from pathlib import Path

from fastapi import status
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.models.entities import InputArtifact

SAFE_REL_PATH_RE = re.compile(r"^[A-Za-z0-9._/\-]+$")


def resolve_safe_data_path(data_root: Path, relative_path: str) -> Path:
    """Resolve a user-supplied relative path strictly inside data_root."""
    if not SAFE_REL_PATH_RE.match(relative_path) or os.path.isabs(relative_path):
        raise ApiError(
            "INVALID_ARTIFACT_PATH",
            "Artifact path must be a valid relative path inside the configured data root.",
            status.HTTP_400_BAD_REQUEST,
        )

    root_real = os.path.realpath(str(data_root))
    target_real = os.path.realpath(os.path.join(root_real, relative_path))
    if not target_real.startswith(root_real + os.sep):
        raise ApiError(
            "PATH_TRAVERSAL_REJECTED",
            "Artifact path escapes the configured data root.",
            status.HTTP_400_BAD_REQUEST,
        )
    if not os.path.isfile(target_real):
        raise ApiError(
            "ARTIFACT_NOT_FOUND",
            "Artifact file was not found inside the configured data root.",
            status.HTTP_404_NOT_FOUND,
        )
    return Path(target_real)


def compute_sha256_and_size(path: Path, data_root: Path, max_bytes: int) -> tuple[str, int]:
    """Stream-compute SHA-256 and enforce max upload/file size."""
    root_real = os.path.realpath(str(data_root))
    target_real = os.path.realpath(str(path))
    if not target_real.startswith(root_real + os.sep):
        raise ApiError(
            "PATH_TRAVERSAL_REJECTED",
            "Artifact path escapes the configured data root.",
            status.HTTP_400_BAD_REQUEST,
        )

    size = os.path.getsize(target_real)
    if size > max_bytes:
        raise ApiError(
            "ARTIFACT_TOO_LARGE",
            "Artifact exceeds configured maximum size.",
            status.HTTP_413_CONTENT_TOO_LARGE,
        )
    digest = hashlib.sha256()
    with open(target_real, "rb") as handle:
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
    sha256, byte_size = compute_sha256_and_size(resolved, data_root, max_upload_mb * 1024 * 1024)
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
