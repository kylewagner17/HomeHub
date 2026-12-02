"""How often a planning task repeats. `once` is a single completion."""

from enum import StrEnum


class TaskRecurrence(StrEnum):
    ONCE = "once"
    DAILY = "daily"
    WEEKLY = "weekly"
    BIWEEKLY = "biweekly"
    MONTHLY = "monthly"
    QUARTERLY = "quarterly"
    YEARLY = "yearly"


TASK_RECURRENCE_PATTERN = "^(once|daily|weekly|biweekly|monthly|quarterly|yearly)$"


def is_repeating(recurrence: str) -> bool:
    return recurrence != TaskRecurrence.ONCE
