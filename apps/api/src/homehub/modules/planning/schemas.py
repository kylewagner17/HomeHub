from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field


class PlanningChecklistResponse(BaseModel):
    id: UUID
    family_id: UUID
    title: str
    created_by: UUID | None
    created_at: datetime
    updated_at: datetime


class CreatePlanningChecklistRequest(BaseModel):
    title: str = Field(min_length=1, max_length=200)


class UpdatePlanningChecklistRequest(BaseModel):
    title: str = Field(min_length=1, max_length=200)


class PlanningTaskResponse(BaseModel):
    id: UUID
    family_id: UUID
    checklist_id: UUID | None
    title: str
    checked: bool
    assigned_by: UUID
    assigned_to: UUID
    sort_order: int
    created_at: datetime
    updated_at: datetime


class CreatePlanningTaskRequest(BaseModel):
    title: str = Field(min_length=1, max_length=500)
    assigned_to: UUID
    assigned_by: UUID | None = None
    checklist_id: UUID | None = None


class UpdatePlanningTaskRequest(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=500)
    checked: bool | None = None
    assigned_to: UUID | None = None
    assigned_by: UUID | None = None
