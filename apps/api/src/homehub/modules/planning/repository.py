from uuid import UUID

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from homehub.modules.planning.models import (
    PlanningBoard,
    PlanningBoardColumn,
    PlanningChecklist,
    PlanningTask,
    PlanningTaskCompletion,
)


class PlanningRepository:
    def __init__(self, session: Session) -> None:
        self._session = session

    def list_checklists(self, family_id: UUID) -> list[PlanningChecklist]:
        stmt = (
            select(PlanningChecklist)
            .where(
                PlanningChecklist.family_id == family_id,
                PlanningChecklist.deleted_at.is_(None),
            )
            .order_by(PlanningChecklist.title.asc())
        )
        return list(self._session.scalars(stmt))

    def get_checklist(self, checklist_id: UUID, family_id: UUID) -> PlanningChecklist | None:
        stmt = select(PlanningChecklist).where(
            PlanningChecklist.id == checklist_id,
            PlanningChecklist.family_id == family_id,
            PlanningChecklist.deleted_at.is_(None),
        )
        return self._session.scalar(stmt)

    def save_checklist(self, row: PlanningChecklist) -> PlanningChecklist:
        self._session.add(row)
        self._session.flush()
        return row

    def list_tasks(
        self,
        family_id: UUID,
        *,
        checklist_id: UUID | None = None,
        assigned_to: UUID | None = None,
        standalone_only: bool = False,
    ) -> list[PlanningTask]:
        stmt = select(PlanningTask).where(
            PlanningTask.family_id == family_id,
            PlanningTask.deleted_at.is_(None),
        )
        if checklist_id is not None:
            stmt = stmt.where(PlanningTask.checklist_id == checklist_id)
        if standalone_only:
            # Board cards also have a null checklist_id; keep them off the standalone list.
            stmt = stmt.where(
                PlanningTask.checklist_id.is_(None),
                PlanningTask.column_id.is_(None),
            )
        if assigned_to is not None:
            # Family-wide tasks (null assignee) belong on every member's list.
            stmt = stmt.where(
                or_(
                    PlanningTask.assigned_to == assigned_to,
                    PlanningTask.assigned_to.is_(None),
                )
            )
        stmt = stmt.order_by(PlanningTask.sort_order.asc(), PlanningTask.created_at.asc())
        return list(self._session.scalars(stmt))

    def list_milestones(self, family_id: UUID) -> list[PlanningTask]:
        stmt = (
            select(PlanningTask)
            .where(
                PlanningTask.family_id == family_id,
                PlanningTask.milestone.is_(True),
                PlanningTask.deleted_at.is_(None),
            )
            .order_by(PlanningTask.due_at.asc(), PlanningTask.created_at.asc())
        )
        return list(self._session.scalars(stmt))

    def get_task(self, task_id: UUID, family_id: UUID) -> PlanningTask | None:
        stmt = select(PlanningTask).where(
            PlanningTask.id == task_id,
            PlanningTask.family_id == family_id,
            PlanningTask.deleted_at.is_(None),
        )
        return self._session.scalar(stmt)

    def next_sort_order(self, family_id: UUID, checklist_id: UUID | None) -> int:
        stmt = select(PlanningTask.sort_order).where(
            PlanningTask.family_id == family_id,
            PlanningTask.deleted_at.is_(None),
        )
        if checklist_id is None:
            stmt = stmt.where(PlanningTask.checklist_id.is_(None))
        else:
            stmt = stmt.where(PlanningTask.checklist_id == checklist_id)
        rows = list(self._session.scalars(stmt))
        if not rows:
            return 0
        return max(rows) + 1

    def save_task(self, row: PlanningTask) -> PlanningTask:
        self._session.add(row)
        self._session.flush()
        return row

    def list_boards(self, family_id: UUID) -> list[PlanningBoard]:
        stmt = (
            select(PlanningBoard)
            .where(PlanningBoard.family_id == family_id, PlanningBoard.deleted_at.is_(None))
            .order_by(PlanningBoard.is_main.desc(), PlanningBoard.title.asc())
        )
        return list(self._session.scalars(stmt))

    def get_main_board(self, family_id: UUID) -> PlanningBoard | None:
        stmt = select(PlanningBoard).where(
            PlanningBoard.family_id == family_id,
            PlanningBoard.is_main.is_(True),
            PlanningBoard.deleted_at.is_(None),
        )
        return self._session.scalar(stmt)

    def get_board(self, board_id: UUID, family_id: UUID) -> PlanningBoard | None:
        stmt = select(PlanningBoard).where(
            PlanningBoard.id == board_id,
            PlanningBoard.family_id == family_id,
            PlanningBoard.deleted_at.is_(None),
        )
        return self._session.scalar(stmt)

    def save_board(self, row: PlanningBoard) -> PlanningBoard:
        self._session.add(row)
        self._session.flush()
        return row

    def list_columns(self, board_id: UUID, family_id: UUID) -> list[PlanningBoardColumn]:
        stmt = (
            select(PlanningBoardColumn)
            .where(
                PlanningBoardColumn.board_id == board_id,
                PlanningBoardColumn.family_id == family_id,
                PlanningBoardColumn.deleted_at.is_(None),
            )
            .order_by(PlanningBoardColumn.position.asc(), PlanningBoardColumn.created_at.asc())
        )
        return list(self._session.scalars(stmt))

    def get_column(self, column_id: UUID, family_id: UUID) -> PlanningBoardColumn | None:
        stmt = select(PlanningBoardColumn).where(
            PlanningBoardColumn.id == column_id,
            PlanningBoardColumn.family_id == family_id,
            PlanningBoardColumn.deleted_at.is_(None),
        )
        return self._session.scalar(stmt)

    def save_column(self, row: PlanningBoardColumn) -> PlanningBoardColumn:
        self._session.add(row)
        self._session.flush()
        return row

    def next_column_position(self, board_id: UUID, family_id: UUID) -> int:
        stmt = select(PlanningBoardColumn.position).where(
            PlanningBoardColumn.board_id == board_id,
            PlanningBoardColumn.family_id == family_id,
            PlanningBoardColumn.deleted_at.is_(None),
        )
        rows = list(self._session.scalars(stmt))
        if not rows:
            return 0
        return max(rows) + 1

    def next_column_sort_order(self, family_id: UUID, column_id: UUID) -> int:
        stmt = select(PlanningTask.sort_order).where(
            PlanningTask.family_id == family_id,
            PlanningTask.column_id == column_id,
            PlanningTask.deleted_at.is_(None),
        )
        rows = list(self._session.scalars(stmt))
        if not rows:
            return 0
        return max(rows) + 1

    def list_tasks_for_columns(
        self, family_id: UUID, column_ids: list[UUID]
    ) -> list[PlanningTask]:
        if not column_ids:
            return []
        stmt = (
            select(PlanningTask)
            .where(
                PlanningTask.family_id == family_id,
                PlanningTask.column_id.in_(column_ids),
                PlanningTask.deleted_at.is_(None),
            )
            .order_by(PlanningTask.sort_order.asc(), PlanningTask.created_at.asc())
        )
        return list(self._session.scalars(stmt))

    def save_completion(self, row: PlanningTaskCompletion) -> PlanningTaskCompletion:
        self._session.add(row)
        self._session.flush()
        return row

    def list_completions(self, family_id: UUID) -> list[PlanningTaskCompletion]:
        stmt = (
            select(PlanningTaskCompletion)
            .where(PlanningTaskCompletion.family_id == family_id)
            .order_by(PlanningTaskCompletion.completed_at.desc())
        )
        return list(self._session.scalars(stmt))
