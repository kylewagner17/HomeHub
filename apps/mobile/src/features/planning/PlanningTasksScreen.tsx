import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import type { FamilyMemberDto, FamilyMembershipSummary, PlanningTaskDto } from '@homehub/shared';

import { useAuth } from '../auth/AuthContext';
import {
  createPlanningTask,
  fetchFamilyMembers,
  fetchPlanningTasks,
  togglePlanningTaskChecked,
} from '../../sync/apiClient';

type Props = {
  membership: FamilyMembershipSummary;
  checklistId: string | null;
  title: string;
  assignedToFilter: string | null;
  onBack: () => void;
};

export function PlanningTasksScreen({
  membership,
  checklistId,
  title,
  assignedToFilter,
  onBack,
}: Props) {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<PlanningTaskDto[]>([]);
  const [members, setMembers] = useState<FamilyMemberDto[]>([]);
  const [newTitle, setNewTitle] = useState('');
  const [assigneeId, setAssigneeId] = useState<string | null>(null);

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
          setAssigneeId(user.id);
        }
      })
      .catch(() => undefined);
  }, [membership.family_id, user?.id]);

  useEffect(() => {
    reload().catch(() => undefined);
  }, [reload]);

  async function addTask() {
    const trimmed = newTitle.trim();
    if (!trimmed || !assigneeId) {
      return;
    }
    await createPlanningTask(membership.family_id, {
      title: trimmed,
      assigned_to: assigneeId,
      checklist_id: checklistId ?? undefined,
    });
    setNewTitle('');
    await reload();
  }

  async function toggleTask(taskId: string) {
    await togglePlanningTaskChecked(membership.family_id, taskId);
    await reload();
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Button title="Back" onPress={onBack} />
        <Text style={styles.heading}>{title}</Text>
      </View>
      <FlatList
        data={tasks}
        keyExtractor={item => item.id}
        renderItem={({ item }) => (
          <Pressable
            style={styles.row}
            onPress={() => toggleTask(item.id).catch(() => undefined)}>
            <Text style={[styles.check, item.checked && styles.checkOn]}>
              {item.checked ? '✓' : '○'}
            </Text>
            <View style={styles.rowBody}>
              <Text style={[styles.taskTitle, item.checked && styles.checkedTitle]}>
                {item.title}
              </Text>
              <Text style={styles.meta}>
                To: {memberNames.get(item.assigned_to) ?? item.assigned_to.slice(0, 8)} · By:{' '}
                {memberNames.get(item.assigned_by) ?? item.assigned_by.slice(0, 8)}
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
            value={newTitle}
            onChangeText={setNewTitle}
          />
          <View style={styles.assigneeRow}>
            {members.map(m => (
              <Pressable
                key={m.user_id}
                style={[styles.chip, assigneeId === m.user_id && styles.chipOn]}
                onPress={() => setAssigneeId(m.user_id)}>
                <Text>{m.display_name}</Text>
              </Pressable>
            ))}
          </View>
          <Button title="Add task" onPress={() => addTask().catch(() => undefined)} />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: 48, paddingHorizontal: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  heading: { fontSize: 18, fontWeight: '600', flex: 1 },
  row: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 10, gap: 10 },
  check: { fontSize: 22, width: 28, color: '#888' },
  checkOn: { color: '#2e7d32' },
  rowBody: { flex: 1 },
  taskTitle: { fontSize: 16 },
  checkedTitle: { textDecorationLine: 'line-through', color: '#666' },
  meta: { fontSize: 12, color: '#666', marginTop: 2 },
  section: { fontWeight: '600', marginTop: 12 },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    padding: 10,
    marginTop: 8,
  },
  assigneeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 8 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, backgroundColor: '#eee', borderRadius: 8 },
  chipOn: { backgroundColor: '#cce5ff' },
});
