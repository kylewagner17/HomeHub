import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { colors, radius } from './theme';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

type Props = {
  title: string;
  onPress?: () => void;
  disabled?: boolean;
  variant?: Variant;
  /** Sit beside a field instead of stretching across the row. */
  compact?: boolean;
};

/** One button language: filled for the main action, text for back and cancel. */
export function AppButton({
  title,
  onPress,
  disabled,
  variant = 'primary',
  compact = false,
}: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        compact && styles.compact,
        variant === 'primary' && styles.primary,
        variant === 'secondary' && styles.secondary,
        variant === 'ghost' && styles.ghost,
        variant === 'danger' && styles.danger,
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Text
        style={[
          styles.label,
          variant === 'primary' && styles.labelOnAccent,
          variant === 'secondary' && styles.labelInk,
          variant === 'ghost' && styles.labelAccent,
          variant === 'danger' && styles.labelDanger,
          disabled && styles.labelDisabled,
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  compact: {
    minHeight: 44,
    paddingHorizontal: 14,
    alignSelf: 'flex-start',
  },
  primary: { backgroundColor: colors.accent },
  secondary: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  ghost: { backgroundColor: 'transparent', minHeight: 40, paddingVertical: 8 },
  danger: { backgroundColor: 'transparent', minHeight: 40, paddingVertical: 8 },
  pressed: { opacity: 0.72 },
  disabled: { opacity: 0.45 },
  label: { fontSize: 16, fontWeight: '600' },
  labelOnAccent: { color: '#FFFFFF' },
  labelInk: { color: colors.ink },
  labelAccent: { color: colors.accent },
  labelDanger: { color: colors.danger },
  labelDisabled: { color: colors.muted },
});
