import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AppButton } from './AppButton';
import { colors } from './theme';

type Props = {
  title: string;
  onBack?: () => void;
  actionLabel?: string;
  onAction?: () => void;
  trailing?: React.ReactNode;
};

/** Labeled back control so navigation does not depend on a system button or an icon alone. */
export function ScreenHeader({
  title,
  onBack,
  actionLabel,
  onAction,
  trailing,
}: Props) {
  return (
    <View style={styles.row}>
      {onBack ? (
        <AppButton title="Back" variant="ghost" compact onPress={onBack} />
      ) : (
        <View style={styles.spacer} />
      )}
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
      {trailing ??
        (actionLabel && onAction ? (
          <AppButton
            title={actionLabel}
            variant="ghost"
            compact
            onPress={onAction}
          />
        ) : (
          <View style={styles.spacer} />
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    marginBottom: 8,
  },
  title: {
    flex: 1,
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '600',
    color: colors.ink,
    letterSpacing: -0.2,
  },
  spacer: { width: 64 },
});
