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
  PlanningBoardDto,
} from '@homehub/shared';

import { AppButton } from '../../components/AppButton';
import { Screen } from '../../components/Screen';
import { ScreenHeader } from '../../components/ScreenHeader';
import { colors } from '../../components/theme';
import { createPlanningBoard, fetchPlanningBoards } from '../../sync/apiClient';

type Props = {
  membership: FamilyMembershipSummary;
  onBack: () => void;
  onOpenBoard: (board: PlanningBoardDto) => void;
  onOpenHistory: () => void;
};

export function PlanningBoardsScreen({
  membership,
  onBack,
  onOpenBoard,
  onOpenHistory,
}: Props) {
  const [boards, setBoards] = useState<PlanningBoardDto[]>([]);
  const [title, setTitle] = useState('');
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    const list = await fetchPlanningBoards(membership.family_id);
    setBoards(list);
  }, [membership.family_id]);

  useEffect(() => {
    reload()
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [reload]);

  async function addBoard() {
    const trimmed = title.trim();
    if (!trimmed) {
      return;
    }
    await createPlanningBoard(membership.family_id, trimmed);
    setTitle('');
    await reload();
  }

  return (
    <Screen>
      <View style={styles.container}>
        <ScreenHeader
          title="Boards"
          onBack={onBack}
          actionLabel="History"
          onAction={onOpenHistory}
        />
        <Text style={styles.meta}>
          {membership.role === 'admin'
            ? 'You see every card on a board.'
            : 'You see cards assigned to you.'}
        </Text>
        {loading ? (
          <Text style={styles.meta}>Loading…</Text>
        ) : (
          <FlatList
            data={boards}
            keyExtractor={item => item.id}
            renderItem={({ item }) => (
              <Pressable
                style={({ pressed }) => [
                  styles.card,
                  pressed && styles.cardPressed,
                ]}
                onPress={() => onOpenBoard(item)}
              >
                <Text style={styles.cardTitle}>{item.title}</Text>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
            )}
            ListEmptyComponent={<Text style={styles.meta}>No boards yet</Text>}
          />
        )}
        <TextInput
          style={styles.input}
          placeholder="New board name"
          placeholderTextColor={colors.placeholder}
          value={title}
          onChangeText={setTitle}
        />
        <AppButton
          title="Add board"
          onPress={() => addBoard().catch(() => undefined)}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: 8, paddingHorizontal: 20 },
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
  cardPressed: { backgroundColor: colors.accentSoft },
  cardTitle: { flex: 1, fontSize: 16, fontWeight: '600', color: colors.ink },
  chevron: { fontSize: 22, color: colors.muted },
  meta: { color: colors.muted, marginBottom: 8, lineHeight: 20 },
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
