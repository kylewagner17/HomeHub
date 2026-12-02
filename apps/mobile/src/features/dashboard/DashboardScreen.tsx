import React from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import type { FamilyMembershipSummary } from '@homehub/shared';

import { AppButton } from '../../components/AppButton';
import { Screen } from '../../components/Screen';
import { colors } from '../../components/theme';
import { useAuth } from '../auth/AuthContext';
import { modulesForRole } from './dashboardModules';

type Props = {
  membership: FamilyMembershipSummary;
  onOpenGroceries: () => void;
  onOpenReminders: () => void;
  onOpenMaintenance: () => void;
  onOpenCalendar: () => void;
  onOpenPlanning: () => void;
  onOpenMyTasks: () => void;
  onOpenBoards: () => void;
  onOpenMilestones: () => void;
};

const MODULE_HINT: Record<string, string> = {
  groceries: 'Shared lists that work offline',
  reminders: 'Alerts that repeat on a schedule',
  maintenance: 'Home, car, and household stock',
  calendar: 'Month view and event list',
  planning: 'Checklists, boards, and milestones',
  tasks: 'Tasks assigned to you',
  boards: 'Board cards assigned to you',
  milestones: 'Dates assigned to you',
};

export function DashboardScreen({
  membership,
  onOpenGroceries,
  onOpenReminders,
  onOpenMaintenance,
  onOpenCalendar,
  onOpenPlanning,
  onOpenMyTasks,
  onOpenBoards,
  onOpenMilestones,
}: Props) {
  const { user, signOut } = useAuth();
  const modules = modulesForRole(membership.role);

  return (
    <Screen>
      <View style={styles.container}>
        <Text style={styles.brand}>HomeHub</Text>
        <Text style={styles.title}>{membership.family_name}</Text>
        <View style={styles.identity}>
          <Text style={styles.subtitle}>{user?.display_name}</Text>
          <View style={styles.rolePill}>
            <Text style={styles.roleText}>
              {membership.role === 'admin' ? 'Parent (admin)' : 'Member'}
            </Text>
          </View>
        </View>
        <View style={styles.invite}>
          <Text style={styles.inviteLabel}>Invite code</Text>
          <Text style={styles.inviteCode}>{membership.invite_code}</Text>
          <Text style={styles.inviteHint}>
            Share this so someone can join your family.
          </Text>
        </View>
        <FlatList
          data={modules}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const isGroceries = item.id === 'groceries';
            const isReminders = item.id === 'reminders';
            const isMaintenance = item.id === 'maintenance';
            const isCalendar = item.id === 'calendar';
            const isPlanning = item.id === 'planning';
            const isTasks = item.id === 'tasks';
            const isBoards = item.id === 'boards';
            const isMilestones = item.id === 'milestones';
            const wired =
              isGroceries ||
              isReminders ||
              isMaintenance ||
              isCalendar ||
              isPlanning ||
              isTasks ||
              isBoards ||
              isMilestones;
            return (
              <Pressable
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.card,
                  pressed && wired && styles.cardPressed,
                  !wired && styles.cardDisabled,
                ]}
                disabled={!wired}
                onPress={
                  isGroceries
                    ? onOpenGroceries
                    : isReminders
                    ? onOpenReminders
                    : isMaintenance
                    ? onOpenMaintenance
                    : isCalendar
                    ? onOpenCalendar
                    : isPlanning
                    ? onOpenPlanning
                    : isTasks
                    ? onOpenMyTasks
                    : isBoards
                    ? onOpenBoards
                    : isMilestones
                    ? onOpenMilestones
                    : undefined
                }
              >
                <View style={styles.cardBody}>
                  <Text style={styles.cardTitle}>{item.title}</Text>
                  <Text style={styles.cardMeta}>
                    {MODULE_HINT[item.id] ?? 'Coming in a later milestone'}
                  </Text>
                </View>
                {wired ? <Text style={styles.chevron}>›</Text> : null}
              </Pressable>
            );
          }}
        />
        <AppButton title="Sign out" variant="ghost" onPress={signOut} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 24, paddingTop: 8 },
  brand: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: colors.accent,
  },
  title: {
    fontSize: 32,
    fontWeight: '600',
    color: colors.ink,
    letterSpacing: -0.6,
    marginTop: 4,
  },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  subtitle: { fontSize: 16, color: colors.muted },
  rolePill: {
    backgroundColor: colors.accentSoft,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  roleText: { fontSize: 12, fontWeight: '600', color: colors.accent },
  invite: {
    marginTop: 16,
    marginBottom: 8,
    padding: 16,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  inviteLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.muted,
    letterSpacing: 0.4,
  },
  inviteCode: {
    fontSize: 20,
    fontWeight: '600',
    color: colors.ink,
    marginTop: 4,
    letterSpacing: 1,
  },
  inviteHint: { fontSize: 13, color: colors.muted, marginTop: 4 },
  list: { paddingTop: 12, paddingBottom: 8 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    marginBottom: 8,
  },
  cardPressed: { backgroundColor: colors.accentSoft },
  cardDisabled: { opacity: 0.55 },
  cardBody: { flex: 1 },
  cardTitle: { fontSize: 16, fontWeight: '600', color: colors.ink },
  cardMeta: { fontSize: 13, color: colors.muted, marginTop: 4 },
  chevron: { fontSize: 22, color: colors.muted, marginLeft: 8 },
});
