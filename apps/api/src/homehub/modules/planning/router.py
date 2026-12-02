from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query

from homehub.core.deps import CurrentUser, DbSession
from homehub.modules.planning.schemas import (
    CreatePlanningBoardRequest,
    CreatePlanningChecklistRequest,
    CreatePlanningColumnRequest,
    CreatePlanningTaskRequest,
    MovePlanningTaskRequest,
    PlanningBoardDetailResponse,
    PlanningBoardResponse,
    PlanningChecklistResponse,
    PlanningCompletionResponse,
    PlanningTaskResponse,
    UpdatePlanningBoardRequest,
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


@router.get("/boards", response_model=list[PlanningBoardResponse])
def list_boards(
    family_id: UUID, user: CurrentUser, db: DbSession
) -> list[PlanningBoardResponse]:
    # Listing may seed the family's main board for families created before that board existed.
    result = build_planning_service(db).list_boards(user, family_id)
    db.commit()
    return result


@router.post("/boards", response_model=PlanningBoardDetailResponse)
def create_board(
    family_id: UUID,
    body: CreatePlanningBoardRequest,
    user: CurrentUser,
    db: DbSession,
) -> PlanningBoardDetailResponse:
    result = build_planning_service(db).create_board(user, family_id, body)
    db.commit()
    return result


@router.get("/boards/{board_id}", response_model=PlanningBoardDetailResponse)
def get_board(
    family_id: UUID, board_id: UUID, user: CurrentUser, db: DbSession
) -> PlanningBoardDetailResponse:
    return build_planning_service(db).get_board(user, family_id, board_id)


@router.patch("/boards/{board_id}", response_model=PlanningBoardResponse)
def update_board(
    family_id: UUID,
    board_id: UUID,
    body: UpdatePlanningBoardRequest,
    user: CurrentUser,
    db: DbSession,
) -> PlanningBoardResponse:
    result = build_planning_service(db).update_board(user, family_id, board_id, body)
    db.commit()
    return result


@router.delete("/boards/{board_id}", status_code=204)
def delete_board(family_id: UUID, board_id: UUID, user: CurrentUser, db: DbSession) -> None:
    build_planning_service(db).delete_board(user, family_id, board_id)
    db.commit()


@router.post("/boards/{board_id}/columns", response_model=PlanningBoardDetailResponse)
def create_column(
    family_id: UUID,
    board_id: UUID,
    body: CreatePlanningColumnRequest,
    user: CurrentUser,
    db: DbSession,
) -> PlanningBoardDetailResponse:
    result = build_planning_service(db).create_column(user, family_id, board_id, body)
    db.commit()
    return result


@router.get("/milestones", response_model=list[PlanningTaskResponse])
def list_milestones(
    family_id: UUID, user: CurrentUser, db: DbSession
) -> list[PlanningTaskResponse]:
    return build_planning_service(db).list_milestones(user, family_id)


@router.get("/completions", response_model=list[PlanningCompletionResponse])
def list_completions(
    family_id: UUID, user: CurrentUser, db: DbSession
) -> list[PlanningCompletionResponse]:
    return build_planning_service(db).list_completions(user, family_id)


@router.post("/boards/{board_id}/tasks/{task_id}/move", response_model=PlanningTaskResponse)
def move_task(
    family_id: UUID,
    board_id: UUID,
    task_id: UUID,
    body: MovePlanningTaskRequest,
    user: CurrentUser,
    db: DbSession,
) -> PlanningTaskResponse:
    result = build_planning_service(db).move_task(user, family_id, board_id, task_id, body)
    db.commit()
    return result
