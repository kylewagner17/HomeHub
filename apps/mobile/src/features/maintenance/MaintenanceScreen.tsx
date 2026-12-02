import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import type {
  FamilyMembershipSummary,
  MaintenanceCategory,
  MaintenanceItemDto,
  MaintenanceItemKind,
  StockStatus,
} from '@homehub/shared';

import { AppButton } from '../../components/AppButton';
import { Screen } from '../../components/Screen';
import { ScreenHeader } from '../../components/ScreenHeader';
import { colors } from '../../components/theme';

import {
  completeMaintenanceItem,
  createMaintenanceItem,
  deleteMaintenanceItem,
  fetchMaintenanceHistory,
  fetchMaintenanceItems,
  fetchNotifications,
  markNotificationRead,
  setMaintenanceStockStatus,
} from '../../sync/apiClient';
import { runSync } from '../../sync/syncEngine';
import { formatReminderDateTime } from '../reminders/reminderSchedule';

type Props = {
  membership: FamilyMembershipSummary;
  onBack: () => void;
};

const HOME_KINDS: MaintenanceItemKind[] = [
  'hvac_filter',
  'water_filter',
  'smoke_detector',
  'generic_home',
];

const AUTO_KINDS: MaintenanceItemKind[] = [
  'oil_change',
  'tire_rotation',
  'generic_auto',
];

const KIND_LABELS: Record<MaintenanceItemKind, string> = {
  hvac_filter: 'HVAC filter',
  water_filter: 'Water filter',
  smoke_detector: 'Smoke detector',
  generic_home: 'Other home',
  oil_change: 'Oil change',
  tire_rotation: 'Tire rotation',
  generic_auto: 'Other auto',
  consumable: 'Household item',
};

const STOCK_LABELS = {
  in_stock: 'In stock',
  low: 'Low',
  out: 'Out',
} as const;

function parseOptionalDate(isoDate: string): string | undefined {
  const trimmed = isoDate.trim();
  if (!trimmed) {
    return undefined;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) {
    return undefined;
  }
  return new Date(`${trimmed}T12:00:00`).toISOString();
}

export function MaintenanceScreen({ membership, onBack }: Props) {
  const [tab, setTab] = useState<MaintenanceCategory>('home');
  const [items, setItems] = useState<MaintenanceItemDto[]>([]);
  const [historyCount, setHistoryCount] = useState(0);
  const [title, setTitle] = useState('');
  const [itemKind, setItemKind] = useState<MaintenanceItemKind>('hvac_filter');
  const [intervalMiles, setIntervalMiles] = useState('5000');
  const [nextDueDate, setNextDueDate] = useState('');
  const [completeNextDueDate, setCompleteNextDueDate] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [completeItemId, setCompleteItemId] = useState<string | null>(null);
  const [completeMileage, setCompleteMileage] = useState('');

  const kinds = useMemo(
    (): MaintenanceItemKind[] =>
      tab === 'home' ? HOME_KINDS : tab === 'auto' ? AUTO_KINDS : [],
    [tab],
  );

  const reload = useCallback(async () => {
    const [list, history] = await Promise.all([
      fetchMaintenanceItems(membership.family_id, tab),
      fetchMaintenanceHistory(membership.family_id),
    ]);
    setItems(list);
    setHistoryCount(history.length);
  }, [membership.family_id, tab]);

  useEffect(() => {
    if (kinds.length > 0) {
      setItemKind(kinds[0]);
    }
  }, [tab, kinds]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await reload();
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reload]);

  useEffect(() => {
    const poll = async () => {
      const notes = await fetchNotifications();
      for (const note of notes) {
        if (note.read_at || !note.title.startsWith('Maintenance:')) {
          continue;
        }
        Alert.alert('Maintenance reminder', note.title, [
          {
            text: 'OK',
            onPress: () => markNotificationRead(note.id).catch(() => undefined),
          },
        ]);
      }
    };
    poll().catch(() => undefined);
    const id = setInterval(() => poll().catch(() => undefined), 20_000);
    return () => clearInterval(id);
  }, []);

  async function onAdd() {
    const trimmed = title.trim();
    if (!trimmed) {
      setFormError('Title is required');
      return;
    }
    setFormError(null);
    if (tab === 'items') {
      await createMaintenanceItem(membership.family_id, {
        category: 'items',
        item_kind: 'consumable',
        title: trimmed,
      });
      setTitle('');
      await reload();
      return;
    }
    const parsedDue = nextDueDate ? parseOptionalDate(nextDueDate) : undefined;
    if (nextDueDate.trim() && !parsedDue) {
      setFormError('Use due date format YYYY-MM-DD');
      return;
    }
    const payload: Record<string, unknown> = {
      category: tab,
      item_kind: itemKind,
      title: trimmed,
    };
    if (tab === 'auto') {
      payload.interval_miles = Number(intervalMiles) || undefined;
    }
    if (parsedDue) {
      payload.next_due_at = parsedDue;
    }
    await createMaintenanceItem(membership.family_id, payload);
    setTitle('');
    setNextDueDate('');
    await reload();
  }

  async function onComplete(item: MaintenanceItemDto) {
    if (item.category === 'auto') {
      setCompleteItemId(item.id);
      setCompleteMileage(
        item.current_mileage?.toString() ??
          item.mileage_at_last_service?.toString() ??
          '',
      );
      return;
    }
    const payload: Record<string, unknown> = {
      completed_at: new Date().toISOString(),
    };
    if (completeNextDueDate.trim()) {
      const parsed = parseOptionalDate(completeNextDueDate);
      if (!parsed) {
        setFormError('Use next due date YYYY-MM-DD');
        return;
      }
      payload.next_due_at = parsed;
    }
    await completeMaintenanceItem(membership.family_id, item.id, payload);
    setCompleteNextDueDate('');
    await reload();
  }

  async function submitAutoComplete(item: MaintenanceItemDto) {
    const mileage = Number(completeMileage);
    if (!Number.isFinite(mileage)) {
      setFormError('Enter a valid odometer reading');
      return;
    }
    setFormError(null);
    const payload: Record<string, unknown> = {
      completed_at: new Date().toISOString(),
      mileage_at_completion: mileage,
    };
    if (item.mileage_at_last_service != null) {
      payload.previous_service_mileage = item.mileage_at_last_service;
    }
    if (completeNextDueDate.trim()) {
      const parsed = parseOptionalDate(completeNextDueDate);
      if (parsed) {
        payload.next_due_at = parsed;
      }
    }
    await completeMaintenanceItem(membership.family_id, item.id, payload);
    setCompleteItemId(null);
    setCompleteMileage('');
    setCompleteNextDueDate('');
    await reload();
  }

  async function onStockChange(item: MaintenanceItemDto, status: StockStatus) {
    // Push local grocery lists first so the server can mirror onto every list.
    await runSync(membership.family_id);
    await setMaintenanceStockStatus(membership.family_id, item.id, status);
    await runSync(membership.family_id);
    await reload();
  }

  if (loading) {
    return (
      <Screen>
        <View style={styles.content}>
          <Text style={styles.muted}>Loading maintenance…</Text>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
      >
        <ScreenHeader title="Maintenance" onBack={onBack} />
        <View style={styles.tabRow}>
          {(['home', 'auto', 'items'] as MaintenanceCategory[]).map(option => (
            <Pressable
              key={option}
              style={[styles.tab, tab === option && styles.tabActive]}
              onPress={() => setTab(option)}
            >
              <Text
                style={[styles.tabText, tab === option && styles.tabTextActive]}
              >
                {option === 'home'
                  ? 'Home'
                  : option === 'auto'
                  ? 'Auto'
                  : 'Items'}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.section}>
          {tab === 'items' ? 'Add household item' : `Add ${tab} maintenance`}
        </Text>
        <TextInput
          style={styles.input}
          placeholder="Title"
          placeholderTextColor={colors.placeholder}
          value={title}
          onChangeText={setTitle}
        />
        {tab !== 'items' ? (
          <>
            <Text style={styles.label}>Type</Text>
            <View style={styles.chipRow}>
              {kinds.map(kind => (
                <Pressable
                  key={kind}
                  style={[styles.chip, itemKind === kind && styles.chipActive]}
                  onPress={() => setItemKind(kind)}
                >
                  <Text
                    style={[
                      styles.chipText,
                      itemKind === kind && styles.chipTextActive,
                    ]}
                  >
                    {KIND_LABELS[kind]}
                  </Text>
                </Pressable>
              ))}
            </View>
            {tab === 'auto' ? (
              <TextInput
                style={styles.input}
                placeholder="Interval miles (optional)"
                placeholderTextColor={colors.placeholder}
                value={intervalMiles}
                onChangeText={setIntervalMiles}
                keyboardType="number-pad"
              />
            ) : null}
            <TextInput
              style={styles.input}
              placeholder="Due by date (YYYY-MM-DD)"
              placeholderTextColor={colors.placeholder}
              value={nextDueDate}
              onChangeText={setNextDueDate}
              autoCapitalize="none"
            />
          </>
        ) : null}
        {formError ? <Text style={styles.error}>{formError}</Text> : null}
        <AppButton
          title="Add item"
          onPress={() => onAdd().catch(() => undefined)}
        />

        <Text style={styles.section}>Active items</Text>
        {items.length === 0 ? (
          <Text style={styles.muted}>No items yet.</Text>
        ) : null}
        {items.map(item => (
          <View key={item.id} style={styles.card}>
            <Text style={styles.cardTitle}>
              {item.title}
              {tab !== 'items' ? ` · ${KIND_LABELS[item.item_kind]}` : ''}
            </Text>
            {tab === 'items' ? (
              <>
                <Text style={styles.cardMeta}>
                  Stock:{' '}
                  {item.stock_status
                    ? STOCK_LABELS[item.stock_status]
                    : 'In stock'}
                </Text>
                <View style={styles.stockRow}>
                  {(['in_stock', 'low', 'out'] as StockStatus[]).map(status => (
                    <Pressable
                      key={status}
                      style={[
                        styles.chip,
                        item.stock_status === status && styles.chipActive,
                      ]}
                      onPress={() =>
                        onStockChange(item, status).catch(() => undefined)
                      }
                    >
                      <Text
                        style={[
                          styles.chipText,
                          item.stock_status === status && styles.chipTextActive,
                        ]}
                      >
                        {STOCK_LABELS[status]}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <Text style={styles.cardMeta}>
                  Low adds this item to every grocery list; Out shows it in red
                  on lists.
                </Text>
              </>
            ) : (
              <>
                <Text style={styles.cardMeta}>
                  {item.next_due_at
                    ? `Due ${formatReminderDateTime(item.next_due_at)}`
                    : 'No due date set'}
                  {item.next_due_mileage != null
                    ? ` · ${item.next_due_mileage.toLocaleString()} mi`
                    : ''}
                  {item.overdue ? ' · Overdue' : ''}
                </Text>
                {item.last_completed_at ? (
                  <Text style={styles.cardMeta}>
                    Last done {formatReminderDateTime(item.last_completed_at)}
                  </Text>
                ) : null}
                {completeItemId === item.id ? (
                  <View style={styles.completeBox}>
                    <TextInput
                      style={styles.input}
                      placeholder="Odometer"
                      placeholderTextColor={colors.placeholder}
                      value={completeMileage}
                      onChangeText={setCompleteMileage}
                      keyboardType="number-pad"
                    />
                    <TextInput
                      style={styles.input}
                      placeholder="Next due (YYYY-MM-DD)"
                      placeholderTextColor={colors.placeholder}
                      value={completeNextDueDate}
                      onChangeText={setCompleteNextDueDate}
                      autoCapitalize="none"
                    />
                    <View style={styles.cardActions}>
                      <AppButton
                        title="Save"
                        compact
                        onPress={() =>
                          submitAutoComplete(item).catch(() => undefined)
                        }
                      />
                      <AppButton
                        title="Cancel"
                        variant="ghost"
                        compact
                        onPress={() => setCompleteItemId(null)}
                      />
                    </View>
                  </View>
                ) : (
                  <View style={styles.completeBox}>
                    {item.category === 'home' ? (
                      <TextInput
                        style={styles.input}
                        placeholder="Next due after complete (YYYY-MM-DD)"
                        placeholderTextColor={colors.placeholder}
                        value={completeNextDueDate}
                        onChangeText={setCompleteNextDueDate}
                        autoCapitalize="none"
                      />
                    ) : null}
                    <View style={styles.cardActions}>
                      <AppButton
                        title="Complete"
                        compact
                        onPress={() => onComplete(item).catch(() => undefined)}
                      />
                      <AppButton
                        title="Delete"
                        variant="danger"
                        compact
                        onPress={() =>
                          deleteMaintenanceItem(membership.family_id, item.id)
                            .then(reload)
                            .catch(() => undefined)
                        }
                      />
                    </View>
                  </View>
                )}
              </>
            )}
            {tab === 'items' ? (
              <AppButton
                title="Delete"
                variant="danger"
                compact
                onPress={() =>
                  deleteMaintenanceItem(membership.family_id, item.id)
                    .then(reload)
                    .catch(() => undefined)
                }
              />
            ) : null}
          </View>
        ))}

        <Text style={styles.section}>History ({historyCount} records)</Text>
        <Text style={styles.muted}>
          Completed services are stored on the server for your records.
        </Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32 },
  tabRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  tab: {
    flex: 1,
    padding: 10,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
  },
  tabActive: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  tabText: { fontWeight: '600', color: colors.ink },
  tabTextActive: { color: colors.accent },
  section: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.muted,
    marginTop: 16,
    marginBottom: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.ink,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    fontSize: 16,
    color: colors.ink,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  chipActive: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  chipText: { fontSize: 13, fontWeight: '500', color: colors.ink },
  chipTextActive: { color: colors.accent, fontWeight: '600' },
  error: { color: colors.danger, marginBottom: 8 },
  card: {
    padding: 16,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    marginBottom: 8,
  },
  cardTitle: { fontSize: 16, fontWeight: '600', color: colors.ink },
  cardMeta: { fontSize: 13, color: colors.muted, marginTop: 4, lineHeight: 18 },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  completeBox: { marginTop: 8 },
  stockRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  muted: { color: colors.muted, lineHeight: 20 },
});
