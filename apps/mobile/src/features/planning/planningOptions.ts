/** Compact labels for the task recurrence dropdown. */

export const RECURRENCE_OPTIONS = [
  { id: 'once', label: 'Does not repeat' },
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'biweekly', label: 'Every 2 weeks' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'quarterly', label: 'Quarterly' },
  { id: 'yearly', label: 'Yearly' },
] as const;

export type PlanningRecurrence = (typeof RECURRENCE_OPTIONS)[number]['id'];

export function recurrenceLabel(value: string): string {
  return RECURRENCE_OPTIONS.find(option => option.id === value)?.label ?? value;
}

/** Accepts a calendar day and returns UTC midnight, or null when the text is not a date. */
export function dueDateToIso(value: string): string | null {
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return null;
  }
  return `${trimmed}T00:00:00.000Z`;
}

export function assigneeLabel(
  assignedTo: string | null,
  names: Map<string, string>,
): string {
  if (assignedTo == null) {
    return 'Everyone';
  }
  return names.get(assignedTo) ?? assignedTo.slice(0, 8);
}
