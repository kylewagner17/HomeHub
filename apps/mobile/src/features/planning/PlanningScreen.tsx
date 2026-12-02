import React, { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import type {
  FamilyMembershipSummary,
  PlanningChecklistDto,
} from '@homehub/shared';

import { AppButton } from '../../components/AppButton';
import { Screen } from '../../components/Screen';
import { ScreenHeader } from '../../components/ScreenHeader';
import { colors } from '../../components/theme';
import {
  createPlanningChecklist,
  fetchPlanningChecklists,
} from '../../sync/apiClient';

type Props = {
  membership: FamilyMembershipSummary;
  onBack: () => void;
  onOpenChecklist: (checklist: PlanningChecklistDto) => void;
  onOpenMyTasks: () => void;
  onOpenBoards: () => void;
  onOpenHistory: () => void;
  onOpenMilestones: () => void;
};

export function PlanningScreen({
  membership,
  onBack,
  onOpenChecklist,
  onOpenMyTasks,
  onOpenBoards,
  onOpenHistory,
  onOpenMilestones,
}: Props) {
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
    <Screen>
      <View style={styles.container}>
        <ScreenHeader title="Planning" onBack={onBack} />
        <Pressable
          style={({ pressed }) => [
            styles.card,
            styles.featured,
            pressed && styles.cardPressed,
          ]}
          onPress={onOpenMyTasks}
        >
          <View style={styles.cardBody}>
            <Text style={styles.cardTitle}>Tasks assigned to me</Text>
            <Text style={styles.cardMeta}>
              Check off items from any checklist
            </Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
          onPress={onOpenBoards}
        >
          <View style={styles.cardBody}>
            <Text style={styles.cardTitle}>Boards</Text>
            <Text style={styles.cardMeta}>Columns for shared work</Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
          onPress={onOpenMilestones}
        >
          <View style={styles.cardBody}>
            <Text style={styles.cardTitle}>Milestones</Text>
            <Text style={styles.cardMeta}>
              Due dates on the family calendar
            </Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
          onPress={onOpenHistory}
        >
          <View style={styles.cardBody}>
            <Text style={styles.cardTitle}>Completed</Text>
            <Text style={styles.cardMeta}>
              Who assigned a task, who finished it, and when
            </Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>
        <Text style={styles.section}>Checklists</Text>
        {loading ? (
          <Text style={styles.meta}>Loading…</Text>
        ) : (
          <FlatList
            data={checklists}
            keyExtractor={item => item.id}
            renderItem={({ item }) => (
              <Pressable
                style={({ pressed }) => [
                  styles.card,
                  pressed && styles.cardPressed,
                ]}
                onPress={() => onOpenChecklist(item)}
              >
                <Text style={styles.cardTitle}>{item.title}</Text>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
            )}
            ListEmptyComponent={
              <Text style={styles.meta}>No checklists yet</Text>
            }
          />
        )}
        <TextInput
          style={styles.input}
          placeholder="New checklist name"
          placeholderTextColor={colors.placeholder}
          value={title}
          onChangeText={setTitle}
        />
        <AppButton
          title="Add checklist"
          onPress={() => addChecklist().catch(() => undefined)}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: 8, paddingHorizontal: 20 },
  section: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.muted,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginTop: 8,
    marginBottom: 8,
  },
  featured: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: colors.surface,
    borderRadius: 16,
    marginBottom: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  cardPressed: { opacity: 0.72 },
  cardBody: { flex: 1 },
  cardTitle: { fontSize: 16, fontWeight: '600', color: colors.ink },
  cardMeta: { fontSize: 13, color: colors.muted, marginTop: 4 },
  chevron: { fontSize: 22, color: colors.muted, marginLeft: 8 },
  meta: { color: colors.muted, marginVertical: 8 },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 12,
    marginTop: 8,
    marginBottom: 8,
    fontSize: 16,
    color: colors.ink,
  },
});
