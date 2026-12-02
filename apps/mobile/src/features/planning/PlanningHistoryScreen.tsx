import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import type {
  FamilyMemberDto,
  FamilyMembershipSummary,
  PlanningCompletionDto,
} from '@homehub/shared';

import { Screen } from '../../components/Screen';
import { ScreenHeader } from '../../components/ScreenHeader';
import { colors } from '../../components/theme';
import {
  fetchFamilyMembers,
  fetchPlanningCompletions,
} from '../../sync/apiClient';
import { assigneeLabel } from './planningOptions';

type Props = {
  membership: FamilyMembershipSummary;
  onBack: () => void;
};

export function PlanningHistoryScreen({ membership, onBack }: Props) {
  const [rows, setRows] = useState<PlanningCompletionDto[]>([]);
  const [members, setMembers] = useState<FamilyMemberDto[]>([]);
  const [loading, setLoading] = useState(true);

  const names = useMemo(() => {
    const map = new Map<string, string>();
    for (const member of members) {
      map.set(member.user_id, member.display_name);
    }
    return map;
  }, [members]);

  const reload = useCallback(async () => {
    const [completions, people] = await Promise.all([
      fetchPlanningCompletions(membership.family_id),
      fetchFamilyMembers(membership.family_id),
    ]);
    setRows(completions);
    setMembers(people);
  }, [membership.family_id]);

  useEffect(() => {
    reload()
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [reload]);

  return (
    <Screen>
      <View style={styles.container}>
        <ScreenHeader title="Completed" onBack={onBack} />
        {loading ? (
          <Text style={styles.meta}>Loading…</Text>
        ) : (
          <FlatList
            data={rows}
            keyExtractor={item => item.id}
            ListEmptyComponent={
              <Text style={styles.meta}>No completed tasks yet</Text>
            }
            renderItem={({ item }) => (
              <View style={styles.card}>
                <Text style={styles.title}>{item.title}</Text>
                <Text style={styles.meta}>
                  Assigned by{' '}
                  {item.assigned_by
                    ? assigneeLabel(item.assigned_by, names)
                    : 'Unknown'}{' '}
                  to {assigneeLabel(item.assigned_to, names)}
                </Text>
                <Text style={styles.meta}>
                  Done by{' '}
                  {item.completed_by
                    ? assigneeLabel(item.completed_by, names)
                    : 'Unknown'}
                </Text>
                <Text style={styles.meta}>
                  {new Date(item.completed_at).toLocaleString()}
                </Text>
              </View>
            )}
          />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: 8, paddingHorizontal: 20 },
  card: {
    padding: 16,
    backgroundColor: colors.surface,
    borderRadius: 16,
    marginBottom: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  title: { fontSize: 16, fontWeight: '600', color: colors.ink },
  meta: { fontSize: 13, color: colors.muted, marginTop: 4, lineHeight: 18 },
});
