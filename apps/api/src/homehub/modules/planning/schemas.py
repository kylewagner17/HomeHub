from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field

from homehub.modules.planning.recurrence import TASK_RECURRENCE_PATTERN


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
    column_id: UUID | None
    title: str
    checked: bool
    assigned_by: UUID
    assigned_to: UUID | None
    recurrence: str
    due_at: datetime | None
    milestone: bool
    calendar_event_id: UUID | None
    sort_order: int
    created_at: datetime
    updated_at: datetime


class CreatePlanningTaskRequest(BaseModel):
    title: str = Field(min_length=1, max_length=500)
    # Omitted assigns the task to the current user. assign_everyone stores a null assignee.
    assigned_to: UUID | None = None
    assign_everyone: bool = False
    assigned_by: UUID | None = None
    checklist_id: UUID | None = None
    column_id: UUID | None = None
    recurrence: str = Field(default="once", pattern=TASK_RECURRENCE_PATTERN)
    due_at: datetime | None = None
    milestone: bool = False


class UpdatePlanningTaskRequest(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=500)
    checked: bool | None = None
    assigned_to: UUID | None = None
    assign_everyone: bool | None = None
    assigned_by: UUID | None = None
    recurrence: str | None = Field(default=None, pattern=TASK_RECURRENCE_PATTERN)
    due_at: datetime | None = None
    clear_due_at: bool = False
    milestone: bool | None = None


class PlanningBoardResponse(BaseModel):
    id: UUID
    family_id: UUID
    title: str
    is_main: bool
    created_by: UUID | None
    created_at: datetime
    updated_at: datetime


class CreatePlanningBoardRequest(BaseModel):
    title: str = Field(min_length=1, max_length=200)


class UpdatePlanningBoardRequest(BaseModel):
    title: str = Field(min_length=1, max_length=200)


class PlanningColumnResponse(BaseModel):
    id: UUID
    board_id: UUID
    title: str
    position: int
    marks_complete: bool
    tasks: list[PlanningTaskResponse]


class PlanningBoardDetailResponse(PlanningBoardResponse):
    columns: list[PlanningColumnResponse]


class CreatePlanningColumnRequest(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    marks_complete: bool = False


class MovePlanningTaskRequest(BaseModel):
    column_id: UUID


class PlanningCompletionResponse(BaseModel):
    id: UUID
    family_id: UUID
    task_id: UUID | None
    title: str
    assigned_by: UUID | None
    assigned_to: UUID | None
    completed_by: UUID | None
    recurrence: str
    completed_at: datetime
