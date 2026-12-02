import uuid

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.entities import Project, Sample
from app.repositories.research import ResearchRepository
from app.schemas.research import ProjectCreate, SampleCreate


class DomainNotFoundError(Exception):
    """Raised when a referenced parent entity does not exist."""


class DomainConflictError(Exception):
    """Raised when a unique constraint or state conflict occurs."""


class ResearchService:
    """Business logic boundary for projects and samples."""

    def __init__(self, db: Session) -> None:
        self.repo = ResearchRepository(db)

    def list_projects(self) -> list[Project]:
        return self.repo.list_projects()

    def get_project(self, project_id: uuid.UUID) -> Project:
        project = self.repo.get_project(project_id)
        if project is None:
            raise DomainNotFoundError(f"Project {project_id} not found")
        return project

    def create_project(self, payload: ProjectCreate) -> Project:
        try:
            return self.repo.create_project(name=payload.name, description=payload.description)
        except IntegrityError as exc:
            self.repo.db.rollback()
            raise DomainConflictError(f"Project '{payload.name}' already exists") from exc

    def list_samples(self, project_id: uuid.UUID) -> list[Sample]:
        self.get_project(project_id)
        return self.repo.list_samples_for_project(project_id)

    def create_sample(self, project_id: uuid.UUID, payload: SampleCreate) -> Sample:
        self.get_project(project_id)
        try:
            return self.repo.create_sample(
                project_id=project_id,
                sample_code=payload.sample_code,
                source_type=payload.source_type,
                location_label=payload.location_label,
                metadata_json=payload.metadata_json,
            )
        except IntegrityError as exc:
            self.repo.db.rollback()
            raise DomainConflictError(
                f"Sample '{payload.sample_code}' already exists in project {project_id}"
            ) from exc
