/**
 * M2 grocery lists: reads/writes local SQLite; sync pushes outbox then pulls server changes.
 */
import type { FamilyMembershipSummary } from '@homehub/shared';
import React, { useCallback, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppButton } from '../../components/AppButton';
import { Screen } from '../../components/Screen';
import { ScreenHeader } from '../../components/ScreenHeader';
import { colors } from '../../components/theme';
import { listLocalGroceryLists } from '../../db/groceryListStore';
import { getDatabase } from '../../db/database';
import { createLocalGroceryList, runSync } from '../../sync/syncEngine';

type Props = {
  membership: FamilyMembershipSummary;
  onBack: () => void;
  onOpenList: (listId: string) => void;
};

export function GroceryListsScreen({ membership, onBack, onOpenList }: Props) {
  const [lists, setLists] = useState(() =>
    listLocalGroceryLists(membership.family_id),
  );
  const [newName, setNewName] = useState('');
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  const refresh = useCallback(() => {
    setLists(listLocalGroceryLists(membership.family_id));
  }, [membership.family_id]);

  const handleSync = useCallback(async () => {
    setSyncMessage('Syncing…');
    const result = await runSync(membership.family_id);
    refresh();
    setSyncMessage(
      result.status === 'ok'
        ? 'Synced with server'
        : result.message ?? 'Sync failed',
    );
  }, [membership.family_id, refresh]);

  const handleAdd = useCallback(() => {
    if (!newName.trim()) {
      return;
    }
    createLocalGroceryList(membership.family_id, newName.trim());
    setNewName('');
    refresh();
    handleSync().catch(() => undefined);
  }, [membership.family_id, newName, refresh, handleSync]);

  React.useEffect(() => {
    getDatabase();
    handleSync().catch(() => undefined);
  }, [handleSync]);

  return (
    <Screen>
      <View style={styles.container}>
        <ScreenHeader title="Grocery lists" onBack={onBack} />
        <Text style={styles.subtitle}>
          Lists stay on this device and sync when you are online.
        </Text>
        {syncMessage ? <Text style={styles.sync}>{syncMessage}</Text> : null}
        <View style={styles.row}>
          <TextInput
            style={styles.input}
            placeholder="New list name"
            placeholderTextColor={colors.placeholder}
            value={newName}
            onChangeText={setNewName}
          />
          <AppButton title="Add" compact onPress={handleAdd} />
        </View>
        <FlatList
          style={styles.list}
          data={lists}
          keyExtractor={item => item.id}
          renderItem={({ item }) => (
            <Pressable
              style={({ pressed }) => [
                styles.card,
                pressed && styles.cardPressed,
              ]}
              onPress={() => onOpenList(item.id)}
            >
              <View style={styles.cardBody}>
                <Text style={styles.cardTitle}>{item.name}</Text>
                <Text style={styles.cardMeta}>Open list</Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          )}
          ListEmptyComponent={
            <Text style={styles.empty}>No lists yet. Add one above.</Text>
          }
        />
        <AppButton title="Sync now" variant="secondary" onPress={handleSync} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 20, paddingTop: 8, gap: 8 },
  subtitle: { color: colors.muted, marginBottom: 4, lineHeight: 20 },
  sync: { fontSize: 13, color: colors.ink },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  input: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    padding: 12,
    fontSize: 16,
    color: colors.ink,
  },
  list: { flex: 1 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    marginVertical: 4,
  },
  cardPressed: { backgroundColor: colors.accentSoft },
  cardBody: { flex: 1 },
  cardTitle: { fontSize: 16, fontWeight: '600', color: colors.ink },
  cardMeta: { fontSize: 13, color: colors.muted, marginTop: 2 },
  chevron: { fontSize: 22, color: colors.muted },
  empty: { textAlign: 'center', color: colors.muted, marginTop: 24 },
});
