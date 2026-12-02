import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import type {
  FamilyMemberDto,
  FamilyMembershipSummary,
  PlanningTaskDto,
} from '@homehub/shared';

import { Screen } from '../../components/Screen';
import { ScreenHeader } from '../../components/ScreenHeader';
import { colors } from '../../components/theme';
import {
  fetchFamilyMembers,
  fetchPlanningMilestones,
} from '../../sync/apiClient';
import { assigneeLabel } from './planningOptions';

type Props = {
  membership: FamilyMembershipSummary;
  onBack: () => void;
};

export function PlanningMilestonesScreen({ membership, onBack }: Props) {
  const [rows, setRows] = useState<PlanningTaskDto[]>([]);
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
    const [milestones, people] = await Promise.all([
      fetchPlanningMilestones(membership.family_id),
      fetchFamilyMembers(membership.family_id),
    ]);
    setRows(milestones);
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
        <ScreenHeader title="Milestones" onBack={onBack} />
        <Text style={styles.hint}>
          {membership.role === 'admin'
            ? 'Every family milestone. Each one is also on the calendar.'
            : 'Milestones assigned to you or to everyone.'}
        </Text>
        {loading ? (
          <Text style={styles.meta}>Loading…</Text>
        ) : (
          <FlatList
            data={rows}
            keyExtractor={item => item.id}
            ListEmptyComponent={
              <Text style={styles.meta}>No milestones yet</Text>
            }
            renderItem={({ item }) => {
              const overdue =
                !item.checked &&
                item.due_at != null &&
                new Date(item.due_at).getTime() < Date.now();
              return (
                <View style={styles.card}>
                  <Text style={styles.title}>{item.title}</Text>
                  <Text style={[styles.meta, overdue && styles.overdue]}>
                    {item.due_at
                      ? new Date(item.due_at).toLocaleDateString()
                      : 'No date'}
                    {overdue ? ' · Overdue' : ''}
                  </Text>
                  <Text style={styles.meta}>
                    To: {assigneeLabel(item.assigned_to, names)}
                  </Text>
                </View>
              );
            }}
          />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: 8, paddingHorizontal: 20 },
  hint: { color: colors.muted, marginBottom: 8, lineHeight: 20 },
  card: {
    padding: 16,
    backgroundColor: colors.surface,
    borderRadius: 16,
    marginBottom: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  title: { fontSize: 16, fontWeight: '600', color: colors.ink },
  meta: { fontSize: 13, color: colors.muted, marginTop: 4 },
  overdue: { color: colors.danger, fontWeight: '600' },
});
