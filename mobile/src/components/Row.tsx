import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { color, font } from '../look';
import { Icon, type IconName } from './Art';

type RowProps = { icon: IconName; label: string; onPress: () => void; /** Given only when the row switches something on and off. */ on?: boolean; busy?: boolean };

/** One thing she can do, on a line of its own. */
export default function Row({ icon, label, onPress, on, busy = false }: RowProps) {
  const tone = icon === 'bin' ? '#A3202C' : on ? color.plum : color.ink;
  return (
    <Pressable role="button" aria-label={label} aria-pressed={on} accessibilityState={on === undefined ? undefined : { selected: on }} disabled={busy} aria-busy={busy} onPress={onPress} style={[styles.row, on && styles.on]}>
      {busy ? <ActivityIndicator color={tone} /> : <Icon name={icon} color={tone} />}
      <Text style={[styles.text, { color: tone }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 4, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#DEDBE3' },
  on: { backgroundColor: '#F8E6EE' },
  text: { flexShrink: 1, fontFamily: font.button, fontSize: 16 },
});
