# ADR-009: Planning Wave 1 (M7)

## Status

Accepted — implements architecture M7 Wave 1.

## Context

Families need shared checklists and assignable tasks. Members should check off items like grocery list lines.

## Decisions

- **Online-first:** Tasks and checklists live on the API (same as calendar M6 / reminders M4); no sync entity in Wave 1.
- **Models:** `planning_checklists` and `planning_tasks`. Tasks may belong to a checklist (`checklist_id`) or stand alone (`checklist_id` null).
- **Assignment:** Every task has `assigned_by` and `assigned_to` (both family members). On create, `assigned_by` defaults to the current user when omitted.
- **Check-off:** `PATCH` task with `checked` toggles completion; any family member may update check state (shared list UX, server still enforces membership).

## Consequences

- Wave 2 boards will extend this module without renaming tables.
- Role-based filtering (member sees assigned tasks) is query-level on the API.
