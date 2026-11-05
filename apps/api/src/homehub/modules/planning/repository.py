from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from homehub.modules.planning.models import PlanningChecklist, PlanningTask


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
            stmt = stmt.where(PlanningTask.checklist_id.is_(None))
        if assigned_to is not None:
            stmt = stmt.where(PlanningTask.assigned_to == assigned_to)
        stmt = stmt.order_by(PlanningTask.sort_order.asc(), PlanningTask.created_at.asc())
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
