import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { AppButton } from '../../../components/AppButton';
import { Screen } from '../../../components/Screen';
import { colors } from '../../../components/theme';
import { useAuth } from '../../auth/AuthContext';
import * as api from '../../../sync/apiClient';

export function OnboardingScreen() {
  const { refreshUser } = useAuth();
  const [familyName, setFamilyName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  const create = async () => {
    setError(null);
    try {
      await api.createFamily(familyName.trim());
      await refreshUser();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create family');
    }
  };

  const join = async () => {
    setError(null);
    try {
      await api.joinFamily(inviteCode.trim());
      await refreshUser();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not join family');
    }
  };

  return (
    <Screen>
      <View style={styles.container}>
        <Text style={styles.brand}>HomeHub</Text>
        <Text style={styles.title}>Set up your family</Text>
        <Text style={styles.subtitle}>
          Start a new household, or join one with a code from someone already in
          it.
        </Text>

        <View style={styles.panel}>
          <Text style={styles.section}>Create a family</Text>
          <TextInput
            style={styles.input}
            placeholder="Family name"
            placeholderTextColor={colors.placeholder}
            value={familyName}
            onChangeText={setFamilyName}
          />
          <AppButton title="Create family" onPress={create} />
        </View>

        <View style={styles.panel}>
          <Text style={styles.section}>Join with a code</Text>
          <TextInput
            style={styles.input}
            autoCapitalize="characters"
            placeholder="Invite code"
            placeholderTextColor={colors.placeholder}
            value={inviteCode}
            onChangeText={setInviteCode}
          />
          <AppButton title="Join family" variant="secondary" onPress={join} />
        </View>
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, justifyContent: 'center', gap: 16 },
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
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.muted,
    marginBottom: 8,
  },
  panel: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    padding: 16,
    gap: 12,
  },
  section: { fontSize: 16, fontWeight: '600', color: colors.ink },
  input: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    color: colors.ink,
  },
  error: { color: colors.danger },
});
