import React, { useCallback, useEffect, useState } from 'react';
import {
  Button,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import type { FamilyMembershipSummary, PlanningChecklistDto } from '@homehub/shared';

import { createPlanningChecklist, fetchPlanningChecklists } from '../../sync/apiClient';

type Props = {
  membership: FamilyMembershipSummary;
  onBack: () => void;
  onOpenChecklist: (checklist: PlanningChecklistDto) => void;
  onOpenMyTasks: () => void;
};

export function PlanningScreen({ membership, onBack, onOpenChecklist, onOpenMyTasks }: Props) {
  const [checklists, setChecklists] = useState<PlanningChecklistDto[]>([]);
  const [title, setTitle] = useState('');
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    const list = await fetchPlanningChecklists(membership.family_id);
    setChecklists(list);
  }, [membership.family_id]);

  useEffect(() => {
    reload()
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [reload]);

  async function addChecklist() {
    const trimmed = title.trim();
    if (!trimmed) {
      return;
    }
    await createPlanningChecklist(membership.family_id, trimmed);
    setTitle('');
    await reload();
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Button title="Back" onPress={onBack} />
        <Text style={styles.heading}>Planning</Text>
      </View>
      <Pressable style={styles.myTasksCard} onPress={onOpenMyTasks}>
        <Text style={styles.cardTitle}>Tasks assigned to me</Text>
        <Text style={styles.cardMeta}>Check off items from any checklist</Text>
      </Pressable>
      <Text style={styles.section}>Checklists</Text>
      {loading ? (
        <Text style={styles.meta}>Loading…</Text>
      ) : (
        <FlatList
          data={checklists}
          keyExtractor={item => item.id}
          renderItem={({ item }) => (
            <Pressable style={styles.card} onPress={() => onOpenChecklist(item)}>
              <Text style={styles.cardTitle}>{item.title}</Text>
            </Pressable>
          )}
          ListEmptyComponent={<Text style={styles.meta}>No checklists yet</Text>}
        />
      )}
      <TextInput
        style={styles.input}
        placeholder="New checklist name"
        value={title}
        onChangeText={setTitle}
      />
      <Button title="Add checklist" onPress={() => addChecklist().catch(() => undefined)} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: 48, paddingHorizontal: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  heading: { fontSize: 20, fontWeight: '600' },
  section: { fontWeight: '600', marginVertical: 8 },
  myTasksCard: {
    padding: 14,
    backgroundColor: '#e8f4ff',
    borderRadius: 8,
    marginBottom: 8,
  },
  card: {
    padding: 14,
    backgroundColor: '#f4f4f4',
    borderRadius: 8,
    marginBottom: 8,
  },
  cardTitle: { fontSize: 16, fontWeight: '500' },
  cardMeta: { fontSize: 12, color: '#666', marginTop: 4 },
  meta: { color: '#666', marginVertical: 8 },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    padding: 10,
    marginTop: 8,
  },
});
