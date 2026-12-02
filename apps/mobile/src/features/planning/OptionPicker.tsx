import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '../../components/theme';

type Option = { id: string; label: string };

type Props = {
  label: string;
  value: string;
  options: readonly Option[];
  onChange: (id: string) => void;
};

/** One closed control that opens a short list, instead of a row of chips. */
export function OptionPicker({ label, value, options, onChange }: Props) {
  const [open, setOpen] = React.useState(false);
  const current = options.find(option => option.id === value)?.label ?? value;

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [styles.control, pressed && styles.pressed]}
        onPress={() => setOpen(isOpen => !isOpen)}
      >
        <Text style={styles.value}>{current}</Text>
        <Text style={styles.caret}>{open ? '▴' : '▾'}</Text>
      </Pressable>
      {open ? (
        <View style={styles.menu}>
          {options.map(option => {
            const selected = option.id === value;
            return (
              <Pressable
                key={option.id}
                style={({ pressed }) => [
                  styles.item,
                  selected && styles.itemSelected,
                  pressed && styles.pressed,
                ]}
                onPress={() => {
                  onChange(option.id);
                  setOpen(false);
                }}
              >
                <Text
                  style={[styles.itemText, selected && styles.itemTextSelected]}
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 8 },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.muted,
    marginBottom: 6,
  },
  control: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  value: { fontSize: 16, color: colors.ink },
  caret: { color: colors.muted, fontSize: 12 },
  pressed: { backgroundColor: colors.accentSoft },
  menu: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    marginTop: 4,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  item: { paddingHorizontal: 14, paddingVertical: 12 },
  itemSelected: { backgroundColor: colors.accentSoft },
  itemText: { fontSize: 16, color: colors.ink },
  itemTextSelected: { fontWeight: '600', color: colors.accent },
});
