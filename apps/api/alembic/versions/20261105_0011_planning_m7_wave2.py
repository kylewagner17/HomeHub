"""planning boards and columns (M7 Wave 2)

Revision ID: 0011_planning_m7_wave2
Revises: 0010_planning_m7_wave1
Create Date: 2026-11-05

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0011_planning_m7_wave2"
down_revision: str | None = "0010_planning_m7_wave1"
branch_labels: Sequence[str] | None = None
depends_on: Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "planning_boards",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("family_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("created_by", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["family_id"], ["families.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["created_by"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_planning_boards_family_id", "planning_boards", ["family_id"])

    op.create_table(
        "planning_board_columns",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("family_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("board_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False, server_default="0"),
        sa.Column(
            "marks_complete",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["family_id"], ["families.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["board_id"], ["planning_boards.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_planning_board_columns_family_id", "planning_board_columns", ["family_id"]
    )
    op.create_index(
        "ix_planning_board_columns_board_id", "planning_board_columns", ["board_id"]
    )

    # Cards stay on planning_tasks; column_id is null for checklist and standalone tasks.
    op.add_column(
        "planning_tasks",
        sa.Column("column_id", postgresql.UUID(as_uuid=True), nullable=True),
    )
    op.create_foreign_key(
        "fk_planning_tasks_column_id",
        "planning_tasks",
        "planning_board_columns",
        ["column_id"],
        ["id"],
        ondelete="CASCADE",
    )
    op.create_index("ix_planning_tasks_column_id", "planning_tasks", ["column_id"])


def downgrade() -> None:
    op.drop_index("ix_planning_tasks_column_id", table_name="planning_tasks")
    op.drop_constraint("fk_planning_tasks_column_id", "planning_tasks", type_="foreignkey")
    op.drop_column("planning_tasks", "column_id")
    op.drop_index("ix_planning_board_columns_board_id", table_name="planning_board_columns")
    op.drop_index("ix_planning_board_columns_family_id", table_name="planning_board_columns")
    op.drop_table("planning_board_columns")
    op.drop_index("ix_planning_boards_family_id", table_name="planning_boards")
    op.drop_table("planning_boards")
