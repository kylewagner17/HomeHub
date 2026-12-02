"""task assignee, recurrence, main board, completion history

Revision ID: 0012_planning_task_history
Revises: 0011_planning_m7_wave2
Create Date: 2026-11-05

"""

from collections.abc import Sequence
from uuid import uuid4

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0012_planning_task_history"
down_revision: str | None = "0011_planning_m7_wave2"
branch_labels: Sequence[str] | None = None
depends_on: Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "planning_tasks",
        sa.Column("recurrence", sa.String(length=16), nullable=False, server_default="once"),
    )
    op.alter_column("planning_tasks", "assigned_to", existing_type=postgresql.UUID(as_uuid=True), nullable=True)

    op.add_column(
        "planning_boards",
        sa.Column("is_main", sa.Boolean(), nullable=False, server_default=sa.text("false")),
    )

    op.create_table(
        "planning_task_completions",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("family_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("task_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("title", sa.String(length=500), nullable=False),
        sa.Column("assigned_by", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("assigned_to", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("completed_by", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("recurrence", sa.String(length=16), nullable=False, server_default="once"),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["family_id"], ["families.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["task_id"], ["planning_tasks.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["assigned_by"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["assigned_to"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["completed_by"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_planning_task_completions_family_id",
        "planning_task_completions",
        ["family_id"],
    )
    op.create_index(
        "ix_planning_task_completions_task_id",
        "planning_task_completions",
        ["task_id"],
    )

    # Families that already exist get a Main board with the same default columns as a new board.
    bind = op.get_bind()
    families = bind.execute(sa.text("SELECT id FROM families")).fetchall()
    for (family_id,) in families:
        already = bind.execute(
            sa.text(
                "SELECT id FROM planning_boards "
                "WHERE family_id = :family_id AND is_main IS TRUE AND deleted_at IS NULL"
            ),
            {"family_id": family_id},
        ).first()
        if already is not None:
            continue
        board_id = uuid4()
        bind.execute(
            sa.text(
                "INSERT INTO planning_boards "
                "(id, family_id, title, is_main, created_by, created_at, updated_at) "
                "VALUES (:id, :family_id, 'Main', TRUE, NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)"
            ),
            {"id": board_id, "family_id": family_id},
        )
        for position, (title, marks_complete) in enumerate(
            (("To do", False), ("In progress", False), ("Done", True))
        ):
            bind.execute(
                sa.text(
                    "INSERT INTO planning_board_columns "
                    "(id, family_id, board_id, title, position, marks_complete, created_at, updated_at) "
                    "VALUES (:id, :family_id, :board_id, :title, :position, :marks_complete, "
                    "CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)"
                ),
                {
                    "id": uuid4(),
                    "family_id": family_id,
                    "board_id": board_id,
                    "title": title,
                    "position": position,
                    "marks_complete": marks_complete,
                },
            )


def downgrade() -> None:
    op.drop_index("ix_planning_task_completions_task_id", table_name="planning_task_completions")
    op.drop_index("ix_planning_task_completions_family_id", table_name="planning_task_completions")
    op.drop_table("planning_task_completions")
    op.drop_column("planning_boards", "is_main")
    op.alter_column("planning_tasks", "assigned_to", existing_type=postgresql.UUID(as_uuid=True), nullable=False)
    op.drop_column("planning_tasks", "recurrence")
