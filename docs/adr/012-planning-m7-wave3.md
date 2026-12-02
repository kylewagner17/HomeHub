# ADR-012: Planning Wave 3 (M7) — milestones

## Status

Accepted — implements architecture M7 Wave 3.

## Context

Extended planning adds due dates and milestones on the existing task row, and those milestones should show on the calendar and the role-based dashboard.

## Decisions

- **Same task row:** `planning_tasks.due_at` and `planning_tasks.milestone`. A milestone requires a due date. A due date without `milestone` stays off the calendar.
- **Calendar link:** A milestone creates or updates one all-day event with `external_provider = homehub_planning` and `external_uid` equal to the task id. Updates and removal touch only that event. Import still skips duplicates and does not rewrite existing HomeHub events.
- **Visibility:** A milestone assigned to one person is a personal calendar event owned by that person. A milestone assigned to everyone is a family event. `GET /planning/milestones` returns every milestone to admins, and only own plus family-wide milestones to members.
- **Dashboard:** Members get a Your milestones tile. Admins open milestones from Planning.

## Consequences

- Deleting the task, turning the milestone off, or deleting its board removes the linked event only.
- Wave 3 does not add a separate milestone table.
