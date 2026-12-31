import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { color, font } from '../look';

type Props = {
  label: string;
  onPress: () => void;
  /** main: plum. danger: red, for what can't be undone. onPlum: white, for plum and dark screens. onDark: an outline, for dark screens. outline and white: for pale colours. quiet: words only. */
  kind: 'main' | 'danger' | 'onPlum' | 'onDark' | 'outline' | 'white' | 'quiet';
  icon?: React.ReactNode;
  busy?: boolean;
};

export default function Button({ label, onPress, kind, icon, busy = false }: Props) {
  const textColor = kind === 'main' || kind === 'danger' || kind === 'onDark' ? color.white : kind === 'outline' ? color.inkSoft : color.plumDark;
  return (
    <Pressable
      role="button"
      aria-label={label} // without it, TalkBack keeps saying "busy" after the first wait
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
  danger: { borderRadius: 24, backgroundColor: '#A3212F' },
  onPlum: { minHeight: 56, borderRadius: 14, backgroundColor: color.white },
  onDark: { minHeight: 56, borderRadius: 14, borderWidth: 1.5, borderColor: '#8D8498' },
  outline: { alignSelf: 'flex-start', borderRadius: 24, borderWidth: 1.5, borderColor: color.inkSoft },
  white: { alignSelf: 'flex-start', borderRadius: 24, backgroundColor: color.white },
  quiet: { alignSelf: 'center', borderRadius: 24 },
  pressed: { opacity: 0.8 },
  label: { flexShrink: 1, textAlign: 'center', fontFamily: font.button, fontSize: 16 },
});
