import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { color, font } from '../look';

type Props = {
  label: string;
  onPress: () => void;
  /** main: plum. onPlum: white, for plum screens. quiet: words only. */
  kind: 'main' | 'onPlum' | 'quiet';
  icon?: React.ReactNode;
  busy?: boolean;
};

export default function Button({ label, onPress, kind, icon, busy = false }: Props) {
  const textColor = kind === 'main' ? color.white : color.plumDark;
  return (
    <Pressable
      role="button"
      disabled={busy}
      aria-busy={busy}
      onPress={onPress}
      style={({ pressed }) => [styles.base, styles[kind], pressed && styles.pressed]}
    >
      {busy ? <ActivityIndicator color={textColor} /> : icon}
      <Text style={[styles.label, { color: textColor }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 18, paddingVertical: 10 },
  main: { borderRadius: 24, backgroundColor: color.plum },
  onPlum: { minHeight: 56, borderRadius: 14, backgroundColor: color.white },
  quiet: { alignSelf: 'center', borderRadius: 24 },
  pressed: { opacity: 0.8 },
  label: { flexShrink: 1, textAlign: 'center', fontFamily: font.button, fontSize: 16 },
});
