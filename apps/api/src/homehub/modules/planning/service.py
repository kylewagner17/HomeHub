from datetime import UTC, datetime
from uuid import UUID, uuid4

from homehub.core.errors import HomeHubError
from homehub.modules.auth.models import User
from homehub.modules.families.repository import FamiliesRepository
from homehub.modules.planning.models import PlanningChecklist, PlanningTask
from homehub.modules.planning.repository import PlanningRepository
from homehub.modules.planning.schemas import (
    CreatePlanningChecklistRequest,
    CreatePlanningTaskRequest,
    PlanningChecklistResponse,
    PlanningTaskResponse,
    UpdatePlanningChecklistRequest,
    UpdatePlanningTaskRequest,
)


class PlanningService:
    """Checklists and assignable tasks (M7 Wave 1)."""

    def __init__(
        self, planning_repo: PlanningRepository, families_repo: FamiliesRepository
    ) -> None:
        self._repo = planning_repo
        self._families = families_repo

    def list_checklists(self, user: User, family_id: UUID) -> list[PlanningChecklistResponse]:
        self._require_member(user.id, family_id)
        return [self._checklist_response(row) for row in self._repo.list_checklists(family_id)]

    def create_checklist(
        self, user: User, family_id: UUID, body: CreatePlanningChecklistRequest
    ) -> PlanningChecklistResponse:
        self._require_member(user.id, family_id)
        row = PlanningChecklist(
            id=uuid4(),
            family_id=family_id,
            title=body.title.strip(),
            created_by=user.id,
        )
        self._repo.save_checklist(row)
        return self._checklist_response(row)

    def update_checklist(
        self,
        user: User,
        family_id: UUID,
        checklist_id: UUID,
        body: UpdatePlanningChecklistRequest,
    ) -> PlanningChecklistResponse:
        self._require_member(user.id, family_id)
        row = self._repo.get_checklist(checklist_id, family_id)
        if row is None:
            raise HomeHubError("NOT_FOUND", "Checklist not found", status_code=404)
        row.title = body.title.strip()
        self._repo.save_checklist(row)
        return self._checklist_response(row)

    def delete_checklist(self, user: User, family_id: UUID, checklist_id: UUID) -> None:
        self._require_member(user.id, family_id)
        row = self._repo.get_checklist(checklist_id, family_id)
        if row is None:
            raise HomeHubError("NOT_FOUND", "Checklist not found", status_code=404)
        now = datetime.now(UTC)
        row.deleted_at = now
        self._repo.save_checklist(row)
        for task in self._repo.list_tasks(family_id, checklist_id=checklist_id):
            task.deleted_at = now
            self._repo.save_task(task)

    def list_tasks(
        self,
        user: User,
        family_id: UUID,
        *,
        checklist_id: UUID | None = None,
        assigned_to: UUID | None = None,
        standalone_only: bool = False,
    ) -> list[PlanningTaskResponse]:
        self._require_member(user.id, family_id)
        if checklist_id is not None:
            checklist = self._repo.get_checklist(checklist_id, family_id)
            if checklist is None:
                raise HomeHubError("NOT_FOUND", "Checklist not found", status_code=404)
        rows = self._repo.list_tasks(
            family_id,
            checklist_id=checklist_id,
            assigned_to=assigned_to,
            standalone_only=standalone_only,
        )
        return [self._task_response(row) for row in rows]

    def create_task(
        self, user: User, family_id: UUID, body: CreatePlanningTaskRequest
    ) -> PlanningTaskResponse:
        self._require_member(user.id, family_id)
        assigned_by = body.assigned_by or user.id
        self._require_member(assigned_by, family_id)
        self._require_member(body.assigned_to, family_id)
        checklist_id = body.checklist_id
        if checklist_id is not None:
            checklist = self._repo.get_checklist(checklist_id, family_id)
            if checklist is None:
                raise HomeHubError("NOT_FOUND", "Checklist not found", status_code=404)
        sort_order = self._repo.next_sort_order(family_id, checklist_id)
        row = PlanningTask(
            id=uuid4(),
            family_id=family_id,
            checklist_id=checklist_id,
            title=body.title.strip(),
            checked=False,
            assigned_by=assigned_by,
            assigned_to=body.assigned_to,
            sort_order=sort_order,
        )
        self._repo.save_task(row)
        return self._task_response(row)

    def update_task(
        self,
        user: User,
        family_id: UUID,
        task_id: UUID,
        body: UpdatePlanningTaskRequest,
    ) -> PlanningTaskResponse:
        self._require_member(user.id, family_id)
        row = self._repo.get_task(task_id, family_id)
        if row is None:
            raise HomeHubError("NOT_FOUND", "Task not found", status_code=404)
        if body.title is not None:
            row.title = body.title.strip()
        if body.checked is not None:
            row.checked = body.checked
        if body.assigned_to is not None:
            self._require_member(body.assigned_to, family_id)
            row.assigned_to = body.assigned_to
        if body.assigned_by is not None:
            self._require_member(body.assigned_by, family_id)
            row.assigned_by = body.assigned_by
        self._repo.save_task(row)
        return self._task_response(row)

    def toggle_task_checked(
        self, user: User, family_id: UUID, task_id: UUID
    ) -> PlanningTaskResponse:
        """Grocery-style check-off: flip checked for a checklist or standalone task."""
        row = self._repo.get_task(task_id, family_id)
        if row is None:
            raise HomeHubError("NOT_FOUND", "Task not found", status_code=404)
        self._require_member(user.id, family_id)
        row.checked = not row.checked
        self._repo.save_task(row)
        return self._task_response(row)

    def delete_task(self, user: User, family_id: UUID, task_id: UUID) -> None:
        self._require_member(user.id, family_id)
        row = self._repo.get_task(task_id, family_id)
        if row is None:
            raise HomeHubError("NOT_FOUND", "Task not found", status_code=404)
        row.deleted_at = datetime.now(UTC)
        self._repo.save_task(row)

    def _require_member(self, user_id: UUID, family_id: UUID) -> None:
        if self._families.get_membership(user_id, family_id) is None:
            raise HomeHubError("FORBIDDEN", "Not a member of this family", status_code=403)

    @staticmethod
    def _checklist_response(row: PlanningChecklist) -> PlanningChecklistResponse:
        return PlanningChecklistResponse(
            id=row.id,
            family_id=row.family_id,
            title=row.title,
            created_by=row.created_by,
            created_at=row.created_at,
            updated_at=row.updated_at,
        )

    @staticmethod
    def _task_response(row: PlanningTask) -> PlanningTaskResponse:
        return PlanningTaskResponse(
            id=row.id,
            family_id=row.family_id,
            checklist_id=row.checklist_id,
            title=row.title,
            checked=row.checked,
            assigned_by=row.assigned_by,
            assigned_to=row.assigned_to,
            sort_order=row.sort_order,
            created_at=row.created_at,
            updated_at=row.updated_at,
        )


def build_planning_service(session) -> PlanningService:
    return PlanningService(PlanningRepository(session), FamiliesRepository(session))
