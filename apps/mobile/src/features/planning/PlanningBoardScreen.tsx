import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import type {
  FamilyMemberDto,
  FamilyMembershipSummary,
  PlanningBoardDetailDto,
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
  fetchPlanningBoard,
  movePlanningTask,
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
  boardId: string;
  title: string;
  onBack: () => void;
  onOpenHistory: () => void;
};

export function PlanningBoardScreen({
  membership,
  boardId,
  title,
  onBack,
  onOpenHistory,
}: Props) {
  const { user } = useAuth();
  const [board, setBoard] = useState<PlanningBoardDetailDto | null>(null);
  const [members, setMembers] = useState<FamilyMemberDto[]>([]);
  const [newTitle, setNewTitle] = useState('');
  const [assigneeId, setAssigneeId] = useState('everyone');
  const [recurrence, setRecurrence] = useState<PlanningRecurrence>('once');
  const [dueDate, setDueDate] = useState('');
  const [milestone, setMilestone] = useState(false);

  const memberNames = useMemo(() => {
    const map = new Map<string, string>();
    for (const member of members) {
      map.set(member.user_id, member.display_name);
    }
    return map;
  }, [members]);

  const reload = useCallback(async () => {
    const detail = await fetchPlanningBoard(membership.family_id, boardId);
    setBoard(detail);
  }, [boardId, membership.family_id]);

  useEffect(() => {
    fetchFamilyMembers(membership.family_id)
      .then(rows => {
        setMembers(rows);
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

  const firstColumnId = board?.columns[0]?.id ?? null;

  async function addCard() {
    const trimmed = newTitle.trim();
    const dueAt = dueDateToIso(dueDate);
    if (
      !trimmed ||
      !firstColumnId ||
      (dueDate.trim() !== '' && !dueAt) ||
      (milestone && !dueAt)
    ) {
      return;
    }
    await createPlanningTask(membership.family_id, {
      title: trimmed,
      column_id: firstColumnId,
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

  async function moveCard(task: PlanningTaskDto, columnIndex: number) {
    if (!board) {
      return;
    }
    const next = board.columns[columnIndex + 1];
    if (!next) {
      return;
    }
    await movePlanningTask(membership.family_id, boardId, task.id, next.id);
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
        <ScrollView horizontal contentContainerStyle={styles.columns}>
          {(board?.columns ?? []).map((column, index) => (
            <View key={column.id} style={styles.column}>
              <Text style={styles.columnTitle}>{column.title}</Text>
              {column.tasks.map(task => {
                const canMove =
                  membership.role === 'admin' ||
                  task.assigned_to == null ||
                  task.assigned_to === user?.id;
                const hasNext = index < (board?.columns.length ?? 0) - 1;
                return (
                  <View key={task.id} style={styles.card}>
                    <Text
                      style={[styles.cardTitle, task.checked && styles.checked]}
                    >
                      {task.title}
                    </Text>
                    <Text style={styles.meta}>
                      {assigneeLabel(task.assigned_to, memberNames)}
                      {task.recurrence !== 'once'
                        ? ` · ${recurrenceLabel(task.recurrence)}`
                        : ''}
                      {task.due_at
                        ? ` · Due ${new Date(task.due_at).toLocaleDateString()}`
                        : ''}
                      {task.milestone ? ' · Milestone' : ''}
                    </Text>
                    {canMove && hasNext ? (
                      <Pressable
                        onPress={() =>
                          moveCard(task, index).catch(() => undefined)
                        }
                      >
                        <Text style={styles.move}>Move to next column</Text>
                      </Pressable>
                    ) : null}
                  </View>
                );
              })}
            </View>
          ))}
        </ScrollView>
        <Text style={styles.section}>Add card to To do</Text>
        <TextInput
          style={styles.input}
          placeholder="Card title"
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
          <Text style={[styles.milestoneText, milestone && styles.milestoneOn]}>
            {milestone ? 'Shows on the calendar' : 'Also show on the calendar'}
          </Text>
        </Pressable>
        <AppButton
          title="Add card"
          onPress={() => addCard().catch(() => undefined)}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: 8, paddingHorizontal: 20 },
  columns: { gap: 12, paddingBottom: 12 },
  column: {
    width: 220,
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    padding: 12,
    alignSelf: 'flex-start',
  },
  columnTitle: { fontWeight: '600', color: colors.ink, marginBottom: 8 },
  card: {
    backgroundColor: colors.bg,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  cardTitle: { fontSize: 15, color: colors.ink },
  checked: { textDecorationLine: 'line-through', color: colors.muted },
  meta: { fontSize: 12, color: colors.muted, marginTop: 4, lineHeight: 16 },
  move: { color: colors.accent, marginTop: 8, fontWeight: '600' },
  section: { fontWeight: '600', color: colors.ink, marginTop: 8 },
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
