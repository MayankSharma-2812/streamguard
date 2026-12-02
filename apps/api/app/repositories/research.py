import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.entities import Project, ReadBatch, Sample, SequencingRun


class ResearchRepository:
    """Data-access boundary for core StreamGuard entities."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def list_projects(self) -> list[Project]:
        return list(self.db.scalars(select(Project).order_by(Project.created_at.desc())))

    def get_project(self, project_id: uuid.UUID) -> Project | None:
        return self.db.get(Project, project_id)

    def create_project(self, name: str, description: str | None = None) -> Project:
        project = Project(name=name, description=description)
        self.db.add(project)
        self.db.commit()
        self.db.refresh(project)
        return project

    def list_samples_for_project(self, project_id: uuid.UUID) -> list[Sample]:
        stmt = (
            select(Sample).where(Sample.project_id == project_id).order_by(Sample.created_at.desc())
        )
        return list(self.db.scalars(stmt))

    def get_sample(self, sample_id: uuid.UUID) -> Sample | None:
        return self.db.get(Sample, sample_id)

    def create_sample(
        self,
        project_id: uuid.UUID,
        sample_code: str,
        source_type: str,
        location_label: str | None = None,
        metadata_json: dict | None = None,
    ) -> Sample:
        sample = Sample(
            project_id=project_id,
            sample_code=sample_code,
            source_type=source_type,
            location_label=location_label,
            metadata_json=metadata_json or {},
        )
        self.db.add(sample)
        self.db.commit()
        self.db.refresh(sample)
        return sample

    def create_run(
        self,
        sample_id: uuid.UUID,
        run_code: str,
        source_mode: str,
        input_format: str,
        pipeline_profile_id: str,
    ) -> SequencingRun:
        run = SequencingRun(
            sample_id=sample_id,
            run_code=run_code,
            source_mode=source_mode,
            input_format=input_format,
            pipeline_profile_id=pipeline_profile_id,
        )
        self.db.add(run)
        self.db.commit()
        self.db.refresh(run)
        return run

    def create_read_batch(
        self,
        run_id: uuid.UUID,
        ordinal: int,
        batch_checksum: str,
        read_count: int,
        first_read_index: int,
        last_read_index: int,
        artifact_uri: str,
    ) -> ReadBatch:
        batch = ReadBatch(
            run_id=run_id,
            ordinal=ordinal,
            batch_checksum=batch_checksum,
            read_count=read_count,
            first_read_index=first_read_index,
            last_read_index=last_read_index,
            artifact_uri=artifact_uri,
        )
        self.db.add(batch)
        self.db.commit()
        self.db.refresh(batch)
        return batch
