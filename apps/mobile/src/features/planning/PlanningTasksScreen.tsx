import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import type {
  FamilyMemberDto,
  FamilyMembershipSummary,
  PlanningTaskDto,
} from '@homehub/shared';

import { AppButton } from '../../components/AppButton';
import { Screen } from '../../components/Screen';
import { ScreenHeader } from '../../components/ScreenHeader';
import { colors } from '../../components/theme';
import { useAuth } from '../auth/AuthContext';
import {
  createPlanningTask,
  fetchFamilyMembers,
  fetchPlanningTasks,
  togglePlanningTaskChecked,
} from '../../sync/apiClient';
import { OptionPicker } from './OptionPicker';
import {
  RECURRENCE_OPTIONS,
  assigneeLabel,
  dueDateToIso,
  recurrenceLabel,
  type PlanningRecurrence,
} from './planningOptions';

type Props = {
  membership: FamilyMembershipSummary;
  checklistId: string | null;
  title: string;
  assignedToFilter: string | null;
  onBack: () => void;
  onOpenHistory: () => void;
};

export function PlanningTasksScreen({
  membership,
  checklistId,
  title,
  assignedToFilter,
  onBack,
  onOpenHistory,
}: Props) {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<PlanningTaskDto[]>([]);
  const [members, setMembers] = useState<FamilyMemberDto[]>([]);
  const [newTitle, setNewTitle] = useState('');
  const [assigneeId, setAssigneeId] = useState<string>('everyone');
  const [recurrence, setRecurrence] = useState<PlanningRecurrence>('once');
  const [dueDate, setDueDate] = useState('');
  const [milestone, setMilestone] = useState(false);

  const memberNames = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of members) {
      map.set(m.user_id, m.display_name);
    }
    return map;
  }, [members]);

  const reload = useCallback(async () => {
    const list = await fetchPlanningTasks(membership.family_id, {
      checklistId: checklistId ?? undefined,
      assignedTo: assignedToFilter ?? undefined,
    });
    setTasks(list);
  }, [assignedToFilter, checklistId, membership.family_id]);

  useEffect(() => {
    fetchFamilyMembers(membership.family_id)
      .then(ms => {
        setMembers(ms);
        if (user?.id) {
          setAssigneeId(current =>
            current === 'everyone' ? user.id : current,
          );
        }
      })
      .catch(() => undefined);
  }, [membership.family_id, user?.id]);

  useEffect(() => {
    reload().catch(() => undefined);
  }, [reload]);

  async function addTask() {
    const trimmed = newTitle.trim();
    const dueAt = dueDateToIso(dueDate);
    if (
      !trimmed ||
      (dueDate.trim() !== '' && !dueAt) ||
      (milestone && !dueAt)
    ) {
      return;
    }
    await createPlanningTask(membership.family_id, {
      title: trimmed,
      checklist_id: checklistId ?? undefined,
      recurrence,
      due_at: dueAt ?? undefined,
      milestone,
      ...(assigneeId === 'everyone'
        ? { assign_everyone: true }
        : { assigned_to: assigneeId }),
    });
    setNewTitle('');
    setDueDate('');
    setMilestone(false);
    await reload();
  }

  async function toggleTask(taskId: string) {
    await togglePlanningTaskChecked(membership.family_id, taskId);
    await reload();
  }

  return (
    <Screen>
      <View style={styles.container}>
        <ScreenHeader
          title={title}
          onBack={onBack}
          actionLabel="History"
          onAction={onOpenHistory}
        />
        <FlatList
          data={tasks}
          keyExtractor={item => item.id}
          renderItem={({ item }) => (
            <Pressable
              style={({ pressed }) => [
                styles.row,
                pressed && styles.rowPressed,
              ]}
              onPress={() => toggleTask(item.id).catch(() => undefined)}
            >
              <Text style={[styles.check, item.checked && styles.checkOn]}>
                {item.checked ? '✓' : '○'}
              </Text>
              <View style={styles.rowBody}>
                <Text
                  style={[
                    styles.taskTitle,
                    item.checked && styles.checkedTitle,
                  ]}
                >
                  {item.title}
                </Text>
                <Text style={styles.meta}>
                  To: {assigneeLabel(item.assigned_to, memberNames)} · By:{' '}
                  {memberNames.get(item.assigned_by) ??
                    item.assigned_by.slice(0, 8)}
                  {item.recurrence !== 'once'
                    ? ` · ${recurrenceLabel(item.recurrence)}`
                    : ''}
                  {item.due_at
                    ? ` · Due ${new Date(item.due_at).toLocaleDateString()}`
                    : ''}
                  {item.milestone ? ' · Milestone' : ''}
                </Text>
              </View>
            </Pressable>
          )}
          ListEmptyComponent={<Text style={styles.meta}>No tasks</Text>}
        />
        {checklistId !== null ? (
          <>
            <Text style={styles.section}>Add task</Text>
            <TextInput
              style={styles.input}
              placeholder="Task title"
              placeholderTextColor={colors.placeholder}
              value={newTitle}
              onChangeText={setNewTitle}
            />
            <OptionPicker
              label="Assign to"
              value={assigneeId}
              options={[
                { id: 'everyone', label: 'Everyone' },
                ...members.map(member => ({
                  id: member.user_id,
                  label: member.display_name,
                })),
              ]}
              onChange={setAssigneeId}
            />
            <OptionPicker
              label="Repeats"
              value={recurrence}
              options={RECURRENCE_OPTIONS}
              onChange={id => setRecurrence(id as PlanningRecurrence)}
            />
            <TextInput
              style={styles.input}
              placeholder="Due date (YYYY-MM-DD)"
              placeholderTextColor={colors.placeholder}
              value={dueDate}
              onChangeText={setDueDate}
            />
            <Pressable
              style={styles.milestone}
              onPress={() => setMilestone(value => !value)}
            >
              <Text
                style={[styles.milestoneText, milestone && styles.milestoneOn]}
              >
                {milestone
                  ? 'Shows on the calendar'
                  : 'Also show on the calendar'}
              </Text>
            </Pressable>
            <AppButton
              title="Add task"
              onPress={() => addTask().catch(() => undefined)}
            />
          </>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: 8, paddingHorizontal: 20 },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 12,
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  rowPressed: { opacity: 0.7 },
  check: { fontSize: 20, width: 28, color: colors.placeholder },
  checkOn: { color: colors.accent },
  rowBody: { flex: 1 },
  taskTitle: { fontSize: 16, color: colors.ink },
  checkedTitle: { textDecorationLine: 'line-through', color: colors.muted },
  meta: { fontSize: 13, color: colors.muted, marginTop: 2, lineHeight: 18 },
  section: { fontWeight: '600', color: colors.ink, marginTop: 12 },
  milestone: {
    marginVertical: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  milestoneText: { color: colors.ink, fontSize: 15 },
  milestoneOn: { color: colors.accent, fontWeight: '600' },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 12,
    marginTop: 8,
    fontSize: 16,
    color: colors.ink,
  },
});
