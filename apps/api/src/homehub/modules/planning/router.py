from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query

from homehub.core.deps import CurrentUser, DbSession
from homehub.modules.planning.schemas import (
    CreatePlanningChecklistRequest,
    CreatePlanningTaskRequest,
    PlanningChecklistResponse,
    PlanningTaskResponse,
    UpdatePlanningChecklistRequest,
    UpdatePlanningTaskRequest,
)
from homehub.modules.planning.service import build_planning_service

router = APIRouter(prefix="/families/{family_id}/planning", tags=["planning"])


@router.get("/checklists", response_model=list[PlanningChecklistResponse])
def list_checklists(
    family_id: UUID, user: CurrentUser, db: DbSession
) -> list[PlanningChecklistResponse]:
    return build_planning_service(db).list_checklists(user, family_id)


@router.post("/checklists", response_model=PlanningChecklistResponse)
def create_checklist(
    family_id: UUID,
    body: CreatePlanningChecklistRequest,
    user: CurrentUser,
    db: DbSession,
) -> PlanningChecklistResponse:
    result = build_planning_service(db).create_checklist(user, family_id, body)
    db.commit()
    return result


@router.patch("/checklists/{checklist_id}", response_model=PlanningChecklistResponse)
def update_checklist(
    family_id: UUID,
    checklist_id: UUID,
    body: UpdatePlanningChecklistRequest,
    user: CurrentUser,
    db: DbSession,
) -> PlanningChecklistResponse:
    result = build_planning_service(db).update_checklist(user, family_id, checklist_id, body)
    db.commit()
    return result


@router.delete("/checklists/{checklist_id}", status_code=204)
def delete_checklist(
    family_id: UUID, checklist_id: UUID, user: CurrentUser, db: DbSession
) -> None:
    build_planning_service(db).delete_checklist(user, family_id, checklist_id)
    db.commit()


@router.get("/tasks", response_model=list[PlanningTaskResponse])
def list_tasks(
    family_id: UUID,
    user: CurrentUser,
    db: DbSession,
    checklist_id: Annotated[UUID | None, Query()] = None,
    assigned_to: Annotated[UUID | None, Query()] = None,
    standalone: Annotated[bool, Query(description="Only tasks not on a checklist")] = False,
) -> list[PlanningTaskResponse]:
    return build_planning_service(db).list_tasks(
        user,
        family_id,
        checklist_id=checklist_id,
        assigned_to=assigned_to,
        standalone_only=standalone,
    )


@router.post("/tasks", response_model=PlanningTaskResponse)
def create_task(
    family_id: UUID,
    body: CreatePlanningTaskRequest,
    user: CurrentUser,
    db: DbSession,
) -> PlanningTaskResponse:
    result = build_planning_service(db).create_task(user, family_id, body)
    db.commit()
    return result


@router.patch("/tasks/{task_id}", response_model=PlanningTaskResponse)
def update_task(
    family_id: UUID,
    task_id: UUID,
    body: UpdatePlanningTaskRequest,
    user: CurrentUser,
    db: DbSession,
) -> PlanningTaskResponse:
    result = build_planning_service(db).update_task(user, family_id, task_id, body)
    db.commit()
    return result


@router.post("/tasks/{task_id}/toggle-checked", response_model=PlanningTaskResponse)
def toggle_task_checked(
    family_id: UUID, task_id: UUID, user: CurrentUser, db: DbSession
) -> PlanningTaskResponse:
    result = build_planning_service(db).toggle_task_checked(user, family_id, task_id)
    db.commit()
    return result


@router.delete("/tasks/{task_id}", status_code=204)
def delete_task(
    family_id: UUID, task_id: UUID, user: CurrentUser, db: DbSession
) -> None:
    build_planning_service(db).delete_task(user, family_id, task_id)
    db.commit()
