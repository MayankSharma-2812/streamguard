import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.research import ProjectCreate, ProjectRead, SampleCreate, SampleRead
from app.services.research import DomainConflictError, DomainNotFoundError, ResearchService

router = APIRouter(prefix="/api/v1", tags=["projects"])
DbSession = Annotated[Session, Depends(get_db)]


@router.get("/projects", response_model=list[ProjectRead])
def list_projects(db: DbSession) -> list[ProjectRead]:
    return [ProjectRead.model_validate(p) for p in ResearchService(db).list_projects()]


@router.post("/projects", response_model=ProjectRead, status_code=status.HTTP_201_CREATED)
def create_project(payload: ProjectCreate, db: DbSession) -> ProjectRead:
    try:
        project = ResearchService(db).create_project(payload)
        return ProjectRead.model_validate(project)
    except DomainConflictError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc


@router.get("/projects/{project_id}", response_model=ProjectRead)
def get_project(project_id: uuid.UUID, db: DbSession) -> ProjectRead:
    try:
        project = ResearchService(db).get_project(project_id)
        return ProjectRead.model_validate(project)
    except DomainNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.get("/projects/{project_id}/samples", response_model=list[SampleRead])
def list_project_samples(project_id: uuid.UUID, db: DbSession) -> list[SampleRead]:
    try:
        samples = ResearchService(db).list_samples(project_id)
        return [SampleRead.model_validate(s) for s in samples]
    except DomainNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.post(
    "/projects/{project_id}/samples",
    response_model=SampleRead,
    status_code=status.HTTP_201_CREATED,
)
def create_project_sample(
    project_id: uuid.UUID,
    payload: SampleCreate,
    db: DbSession,
) -> SampleRead:
    try:
        sample = ResearchService(db).create_sample(project_id, payload)
        return SampleRead.model_validate(sample)
    except DomainNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except DomainConflictError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
