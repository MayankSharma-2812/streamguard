import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class ProjectCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    description: str | None = None


class ProjectRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    description: str | None
    created_at: datetime
    updated_at: datetime


class SampleCreate(BaseModel):
    sample_code: str = Field(min_length=1, max_length=120)
    source_type: str = Field(min_length=1, max_length=64)
    collected_at: datetime | None = None
    location_label: str | None = Field(default=None, max_length=200)
    metadata_json: dict[str, Any] = Field(default_factory=dict)


class SampleRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    project_id: uuid.UUID
    sample_code: str
    source_type: str
    collected_at: datetime | None
    location_label: str | None
    metadata_json: dict[str, Any]
    created_at: datetime
