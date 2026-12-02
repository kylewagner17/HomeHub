"""planning milestones and due dates (M7 Wave 3)

Revision ID: 0013_planning_m7_wave3
Revises: 0012_planning_task_history
Create Date: 2026-12-02

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0013_planning_m7_wave3"
down_revision: str | None = "0012_planning_task_history"
branch_labels: Sequence[str] | None = None
depends_on: Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "planning_tasks",
        sa.Column("due_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column(
        "planning_tasks",
        sa.Column("milestone", sa.Boolean(), nullable=False, server_default=sa.text("false")),
    )
    op.add_column(
        "planning_tasks",
        sa.Column("calendar_event_id", postgresql.UUID(as_uuid=True), nullable=True),
    )
    op.create_foreign_key(
        "fk_planning_tasks_calendar_event_id",
        "planning_tasks",
        "calendar_events",
        ["calendar_event_id"],
        ["id"],
        ondelete="SET NULL",
    )


def downgrade() -> None:
    op.drop_constraint(
        "fk_planning_tasks_calendar_event_id", "planning_tasks", type_="foreignkey"
    )
    op.drop_column("planning_tasks", "calendar_event_id")
    op.drop_column("planning_tasks", "milestone")
    op.drop_column("planning_tasks", "due_at")
