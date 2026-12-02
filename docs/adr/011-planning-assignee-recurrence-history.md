# ADR-011: Planning assignees, main board, recurrence, history

## Status

Accepted — extends M7 planning (ADR-009, ADR-010).

## Context

Tasks need a family-wide assignee, a board that exists for every family, a repeat schedule that stays compact in the UI, and a record of finished work.

## Decisions

- **Assignee:** `assigned_to` is null when the task is for everyone. If create omits both `assigned_to` and `assign_everyone`, the assignee is the current user.
- **Visibility:** Members see and change their own cards and family-wide cards. Admins see every card. Listing tasks with `assigned_to` includes family-wide tasks, because those sit on each member's list.
- **Main board:** Creating a family inserts a board titled Main (`is_main`). It cannot be deleted. Listing boards seeds one if a family was created before this rule.
- **Recurrence:** `once` (default), `daily`, `weekly`, `biweekly`, `monthly`, `quarterly`, `yearly`. The mobile form uses one closed dropdown.
- **History:** Finishing a task inserts `planning_task_completions` (title, assigned by, assigned to, completed by, when). The row is kept if the task is unchecked or removed. A repeating task is unchecked and returned to the first column that does not mark complete, so the next occurrence can be done again.

## Consequences

- Completion history is family-visible to any member. Open cards stay role-filtered.
