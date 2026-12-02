from datetime import UTC, datetime
from uuid import UUID, uuid4

from homehub.core.errors import HomeHubError
from homehub.modules.auth.models import User
from homehub.modules.calendar.service import CalendarService
from homehub.modules.families.enums import FamilyRole
from homehub.modules.families.models import FamilyMembership
from homehub.modules.families.repository import FamiliesRepository
from homehub.modules.planning.models import (
    PlanningBoard,
    PlanningBoardColumn,
    PlanningChecklist,
    PlanningTask,
    PlanningTaskCompletion,
)
from homehub.modules.planning.recurrence import is_repeating
from homehub.modules.planning.repository import PlanningRepository
from homehub.modules.planning.schemas import (
    CreatePlanningBoardRequest,
    CreatePlanningChecklistRequest,
    CreatePlanningColumnRequest,
    CreatePlanningTaskRequest,
    MovePlanningTaskRequest,
    PlanningBoardDetailResponse,
    PlanningBoardResponse,
    PlanningChecklistResponse,
    PlanningColumnResponse,
    PlanningCompletionResponse,
    PlanningTaskResponse,
    UpdatePlanningBoardRequest,
    UpdatePlanningChecklistRequest,
    UpdatePlanningTaskRequest,
)

# New boards start with these columns. Done sets checked when a card is moved there.
_DEFAULT_COLUMNS: tuple[tuple[str, bool], ...] = (
    ("To do", False),
    ("In progress", False),
    ("Done", True),
)
_MAIN_BOARD_TITLE = "Main"


class PlanningService:
    """Checklists, assignable tasks, boards, and milestones (M7)."""

    def __init__(
        self,
        planning_repo: PlanningRepository,
        families_repo: FamiliesRepository,
        calendar: CalendarService,
    ) -> None:
        self._repo = planning_repo
        self._families = families_repo
        self._calendar = calendar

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
            self._clear_calendar_link(user, family_id, task)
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
        assigned_to = self._resolve_assignee(
            user, family_id, body.assigned_to, body.assign_everyone
        )
        checklist_id = body.checklist_id
        column_id = body.column_id
        if checklist_id is not None and column_id is not None:
            raise HomeHubError(
                "VALIDATION_ERROR",
                "A task belongs to a checklist or a board column, not both",
                status_code=422,
            )
        column: PlanningBoardColumn | None = None
        if checklist_id is not None:
            checklist = self._repo.get_checklist(checklist_id, family_id)
            if checklist is None:
                raise HomeHubError("NOT_FOUND", "Checklist not found", status_code=404)
            sort_order = self._repo.next_sort_order(family_id, checklist_id)
        elif column_id is not None:
            column = self._require_column(column_id, family_id)
            sort_order = self._repo.next_column_sort_order(family_id, column.id)
        else:
            sort_order = self._repo.next_sort_order(family_id, None)
        row = PlanningTask(
            id=uuid4(),
            family_id=family_id,
            checklist_id=checklist_id,
            column_id=column.id if column is not None else None,
            title=body.title.strip(),
            checked=False,
            assigned_by=assigned_by,
            assigned_to=assigned_to,
            recurrence=body.recurrence,
            due_at=body.due_at,
            milestone=body.milestone,
            sort_order=sort_order,
        )
        self._require_milestone_due(row)
        self._repo.save_task(row)
        self._sync_milestone_calendar(user, family_id, row)
        self._repo.save_task(row)
        if column is not None and column.marks_complete:
            self._finish_occurrence(user, family_id, row, done_column=column)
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
        self._assert_can_mutate_board_card(user, family_id, row)
        if body.title is not None:
            row.title = body.title.strip()
        if body.recurrence is not None:
            row.recurrence = body.recurrence
        if body.clear_due_at:
            row.due_at = None
        elif body.due_at is not None:
            row.due_at = body.due_at
        if body.milestone is not None:
            row.milestone = body.milestone
        self._require_milestone_due(row)
        if body.assign_everyone:
            row.assigned_to = None
        elif body.assigned_to is not None:
            self._require_member(body.assigned_to, family_id)
            row.assigned_to = body.assigned_to
        if body.checked is True and not row.checked:
            self._finish_occurrence(user, family_id, row, done_column=None)
        elif body.checked is False:
            row.checked = False
        if body.assigned_by is not None:
            self._require_member(body.assigned_by, family_id)
            row.assigned_by = body.assigned_by
        self._sync_milestone_calendar(user, family_id, row)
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
        self._assert_can_mutate_board_card(user, family_id, row)
        if row.checked:
            row.checked = False
        else:
            self._finish_occurrence(user, family_id, row, done_column=None)
        self._repo.save_task(row)
        return self._task_response(row)

    def delete_task(self, user: User, family_id: UUID, task_id: UUID) -> None:
        self._require_member(user.id, family_id)
        row = self._repo.get_task(task_id, family_id)
        if row is None:
            raise HomeHubError("NOT_FOUND", "Task not found", status_code=404)
        self._assert_can_mutate_board_card(user, family_id, row)
        self._clear_calendar_link(user, family_id, row)
        row.deleted_at = datetime.now(UTC)
        self._repo.save_task(row)

    def list_boards(self, user: User, family_id: UUID) -> list[PlanningBoardResponse]:
        self._require_member(user.id, family_id)
        self.ensure_main_board(family_id, user.id)
        return [self._board_response(row) for row in self._repo.list_boards(family_id)]

    def ensure_main_board(self, family_id: UUID, created_by: UUID | None) -> PlanningBoard:
        """Idempotent. Every family has one Main board (created with the family too)."""
        existing = self._repo.get_main_board(family_id)
        if existing is not None:
            return existing
        board = PlanningBoard(
            id=uuid4(),
            family_id=family_id,
            title=_MAIN_BOARD_TITLE,
            is_main=True,
            created_by=created_by,
        )
        self._repo.save_board(board)
        self._seed_default_columns(family_id, board.id)
        return board

    def list_milestones(self, user: User, family_id: UUID) -> list[PlanningTaskResponse]:
        """Admins see every milestone. Members see their own and family-wide ones."""
        membership = self._membership(user.id, family_id)
        rows = self._repo.list_milestones(family_id)
        if membership.role != FamilyRole.admin:
            rows = [task for task in rows if self._member_can_see_task(task, user.id)]
        return [self._task_response(row) for row in rows]

    def list_completions(
        self, user: User, family_id: UUID
    ) -> list[PlanningCompletionResponse]:
        self._require_member(user.id, family_id)
        return [
            self._completion_response(row) for row in self._repo.list_completions(family_id)
        ]

    def create_board(
        self, user: User, family_id: UUID, body: CreatePlanningBoardRequest
    ) -> PlanningBoardDetailResponse:
        self._require_member(user.id, family_id)
        board = PlanningBoard(
            id=uuid4(),
            family_id=family_id,
            title=body.title.strip(),
            is_main=False,
            created_by=user.id,
        )
        self._repo.save_board(board)
        self._seed_default_columns(family_id, board.id)
        return self.get_board(user, family_id, board.id)

    def get_board(
        self, user: User, family_id: UUID, board_id: UUID
    ) -> PlanningBoardDetailResponse:
        """Admins see every card. Members see their cards and family-wide cards."""
        membership = self._membership(user.id, family_id)
        board = self._repo.get_board(board_id, family_id)
        if board is None:
            raise HomeHubError("NOT_FOUND", "Board not found", status_code=404)
        columns = self._repo.list_columns(board.id, family_id)
        tasks = self._repo.list_tasks_for_columns(family_id, [column.id for column in columns])
        if membership.role != FamilyRole.admin:
            tasks = [task for task in tasks if self._member_can_see_task(task, user.id)]
        tasks_by_column: dict[UUID, list[PlanningTask]] = {column.id: [] for column in columns}
        for task in tasks:
            if task.column_id is not None:
                tasks_by_column.setdefault(task.column_id, []).append(task)
        return PlanningBoardDetailResponse(
            **self._board_response(board).model_dump(),
            columns=[
                PlanningColumnResponse(
                    id=column.id,
                    board_id=column.board_id,
                    title=column.title,
                    position=column.position,
                    marks_complete=column.marks_complete,
                    tasks=[
                        self._task_response(task)
                        for task in tasks_by_column.get(column.id, [])
                    ],
                )
                for column in columns
            ],
        )

    def update_board(
        self,
        user: User,
        family_id: UUID,
        board_id: UUID,
        body: UpdatePlanningBoardRequest,
    ) -> PlanningBoardResponse:
        self._require_member(user.id, family_id)
        board = self._repo.get_board(board_id, family_id)
        if board is None:
            raise HomeHubError("NOT_FOUND", "Board not found", status_code=404)
        board.title = body.title.strip()
        self._repo.save_board(board)
        return self._board_response(board)

    def delete_board(self, user: User, family_id: UUID, board_id: UUID) -> None:
        self._require_member(user.id, family_id)
        board = self._repo.get_board(board_id, family_id)
        if board is None:
            raise HomeHubError("NOT_FOUND", "Board not found", status_code=404)
        if board.is_main:
            raise HomeHubError("CONFLICT", "The main board cannot be deleted", status_code=409)
        now = datetime.now(UTC)
        board.deleted_at = now
        self._repo.save_board(board)
        columns = self._repo.list_columns(board.id, family_id)
        for column in columns:
            column.deleted_at = now
            self._repo.save_column(column)
        for task in self._repo.list_tasks_for_columns(family_id, [column.id for column in columns]):
            self._clear_calendar_link(user, family_id, task)
            task.deleted_at = now
            self._repo.save_task(task)

    def create_column(
        self,
        user: User,
        family_id: UUID,
        board_id: UUID,
        body: CreatePlanningColumnRequest,
    ) -> PlanningBoardDetailResponse:
        self._require_member(user.id, family_id)
        board = self._repo.get_board(board_id, family_id)
        if board is None:
            raise HomeHubError("NOT_FOUND", "Board not found", status_code=404)
        self._repo.save_column(
            PlanningBoardColumn(
                id=uuid4(),
                family_id=family_id,
                board_id=board.id,
                title=body.title.strip(),
                position=self._repo.next_column_position(board.id, family_id),
                marks_complete=body.marks_complete,
            )
        )
        return self.get_board(user, family_id, board.id)

    def move_task(
        self,
        user: User,
        family_id: UUID,
        board_id: UUID,
        task_id: UUID,
        body: MovePlanningTaskRequest,
    ) -> PlanningTaskResponse:
        """Place a board card in another column. Done columns set checked."""
        self._require_member(user.id, family_id)
        board = self._repo.get_board(board_id, family_id)
        if board is None:
            raise HomeHubError("NOT_FOUND", "Board not found", status_code=404)
        task = self._repo.get_task(task_id, family_id)
        if task is None or task.column_id is None:
            raise HomeHubError("NOT_FOUND", "Task not found", status_code=404)
        self._assert_can_mutate_board_card(user, family_id, task)
        source = self._require_column(task.column_id, family_id)
        if source.board_id != board.id:
            raise HomeHubError("NOT_FOUND", "Task not found", status_code=404)
        target = self._require_column(body.column_id, family_id)
        if target.board_id != board.id:
            raise HomeHubError("NOT_FOUND", "Column not found", status_code=404)
        if target.id != task.column_id:
            task.column_id = target.id
            task.sort_order = self._repo.next_column_sort_order(family_id, target.id)
            if target.marks_complete:
                if not task.checked:
                    self._finish_occurrence(user, family_id, task, done_column=target)
            else:
                task.checked = False
        self._repo.save_task(task)
        return self._task_response(task)

    def _require_milestone_due(self, task: PlanningTask) -> None:
        if task.milestone and task.due_at is None:
            raise HomeHubError(
                "VALIDATION_ERROR",
                "A milestone needs a due date",
                status_code=422,
            )

    def _sync_milestone_calendar(self, user: User, family_id: UUID, task: PlanningTask) -> None:
        """Project a milestone onto the calendar. A normal task due date stays off the calendar."""
        if task.milestone and task.due_at is not None:
            task.calendar_event_id = self._calendar.sync_planning_milestone(
                user,
                family_id,
                task_id=task.id,
                linked_event_id=task.calendar_event_id,
                title=task.title,
                due_at=task.due_at,
                assignee_id=task.assigned_to,
            )
            return
        self._clear_calendar_link(user, family_id, task)

    def _clear_calendar_link(self, user: User, family_id: UUID, task: PlanningTask) -> None:
        if task.calendar_event_id is None:
            return
        self._calendar.remove_planning_milestone(
            user, family_id, task.id, task.calendar_event_id
        )
        task.calendar_event_id = None

    def _resolve_assignee(
        self,
        user: User,
        family_id: UUID,
        assigned_to: UUID | None,
        assign_everyone: bool,
    ) -> UUID | None:
        """Omitted assignee means the current user. assign_everyone stores null."""
        if assign_everyone and assigned_to is not None:
            raise HomeHubError(
                "VALIDATION_ERROR",
                "Choose one assignee or everyone, not both",
                status_code=422,
            )
        if assign_everyone:
            return None
        target = assigned_to or user.id
        self._require_member(target, family_id)
        return target

    def _member_can_see_task(self, task: PlanningTask, user_id: UUID) -> bool:
        return task.assigned_to is None or task.assigned_to == user_id

    def _seed_default_columns(self, family_id: UUID, board_id: UUID) -> None:
        for position, (title, marks_complete) in enumerate(_DEFAULT_COLUMNS):
            self._repo.save_column(
                PlanningBoardColumn(
                    id=uuid4(),
                    family_id=family_id,
                    board_id=board_id,
                    title=title,
                    position=position,
                    marks_complete=marks_complete,
                )
            )

    def _finish_occurrence(
        self,
        user: User,
        family_id: UUID,
        task: PlanningTask,
        *,
        done_column: PlanningBoardColumn | None,
    ) -> None:
        """Record who finished the task. Repeating tasks return to the first open column."""
        self._repo.save_completion(
            PlanningTaskCompletion(
                id=uuid4(),
                family_id=family_id,
                task_id=task.id,
                title=task.title,
                assigned_by=task.assigned_by,
                assigned_to=task.assigned_to,
                completed_by=user.id,
                recurrence=task.recurrence,
                completed_at=datetime.now(UTC),
            )
        )
        if is_repeating(task.recurrence):
            task.checked = False
            self._return_repeating_card(family_id, task)
            return
        task.checked = True
        if done_column is not None and task.column_id != done_column.id:
            task.column_id = done_column.id
            task.sort_order = self._repo.next_column_sort_order(family_id, done_column.id)

    def _return_repeating_card(self, family_id: UUID, task: PlanningTask) -> None:
        if task.column_id is None:
            return
        current = self._repo.get_column(task.column_id, family_id)
        if current is None:
            return
        columns = self._repo.list_columns(current.board_id, family_id)
        home = next((column for column in columns if not column.marks_complete), None)
        if home is None or home.id == task.column_id:
            return
        task.column_id = home.id
        task.sort_order = self._repo.next_column_sort_order(family_id, home.id)

    def _require_column(self, column_id: UUID, family_id: UUID) -> PlanningBoardColumn:
        column = self._repo.get_column(column_id, family_id)
        if column is None:
            raise HomeHubError("NOT_FOUND", "Column not found", status_code=404)
        return column

    def _assert_can_mutate_board_card(
        self, user: User, family_id: UUID, task: PlanningTask
    ) -> None:
        """Checklist check-off stays open to the family. Board cards follow assignee visibility."""
        if task.column_id is None:
            return
        membership = self._membership(user.id, family_id)
        if membership.role != FamilyRole.admin and not self._member_can_see_task(task, user.id):
            raise HomeHubError(
                "FORBIDDEN",
                "Only the assignee or an admin can change this card",
                status_code=403,
            )

    def _membership(self, user_id: UUID, family_id: UUID) -> FamilyMembership:
        membership = self._families.get_membership(user_id, family_id)
        if membership is None:
            raise HomeHubError("FORBIDDEN", "Not a member of this family", status_code=403)
        return membership

    def _require_member(self, user_id: UUID, family_id: UUID) -> None:
        self._membership(user_id, family_id)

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
    def _board_response(row: PlanningBoard) -> PlanningBoardResponse:
        return PlanningBoardResponse(
            id=row.id,
            family_id=row.family_id,
            title=row.title,
            is_main=row.is_main,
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
            column_id=row.column_id,
            title=row.title,
            checked=row.checked,
            assigned_by=row.assigned_by,
            assigned_to=row.assigned_to,
            recurrence=row.recurrence,
            due_at=row.due_at,
            milestone=row.milestone,
            calendar_event_id=row.calendar_event_id,
            sort_order=row.sort_order,
            created_at=row.created_at,
            updated_at=row.updated_at,
        )

    @staticmethod
    def _completion_response(row: PlanningTaskCompletion) -> PlanningCompletionResponse:
        return PlanningCompletionResponse(
            id=row.id,
            family_id=row.family_id,
            task_id=row.task_id,
            title=row.title,
            assigned_by=row.assigned_by,
            assigned_to=row.assigned_to,
            completed_by=row.completed_by,
            recurrence=row.recurrence,
            completed_at=row.completed_at,
        )


def build_planning_service(session) -> PlanningService:
    from homehub.modules.calendar.service import build_calendar_service

    return PlanningService(
        PlanningRepository(session),
        FamiliesRepository(session),
        build_calendar_service(session),
    )
