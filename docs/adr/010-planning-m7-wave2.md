# ADR-010: Planning Wave 2 (M7) — boards

## Status

Accepted — implements architecture M7 Wave 2.

## Context

Wave 1 added checklists and assignable tasks. Families also need a Kanban-style board without a second task table.

## Decisions

- **Extend, do not rename:** `planning_tasks` gains nullable `column_id`. Checklist and standalone tasks keep `column_id` null. A task is not both a checklist item and a board card.
- **New tables:** `planning_boards` and `planning_board_columns`. Creating a board seeds To do, In progress, and Done. The Done column has `marks_complete`; moving a card there sets `checked`, and moving it off clears `checked`.
- **Online-first:** Same as Wave 1 — no sync entity.
- **Role visibility:** Any member may open a board. `GET` board returns every card for `admin` and only `assigned_to == current user` for `member`. Members may move or edit only their own cards; admins may change any card. Checklist check-off stays available to any member.
- **Dashboard:** Admins reach boards from Planning. Members get a Your boards tile.

## Consequences

- Wave 3 can add milestones or calendar links on the same task row.
- Soft-deleting a board also soft-deletes its columns and cards.
