import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { color, font } from '../look';

type Props = { label: string; on: boolean; onPress: () => void; /** A colour dot before the words. */ dot?: string; /** Read out instead of the label, when the same word is offered twice on a screen. */ spoken?: string };

/** One answer she can tap; the chosen one is filled. */
export default function Choice({ label, on, onPress, dot, spoken }: Props) {
  return (
    <Pressable role="button" aria-label={spoken} aria-pressed={on} accessibilityState={{ selected: on }} onPress={onPress} style={[styles.base, on && styles.on]}>
      {dot && <View style={[styles.dot, { backgroundColor: dot }]} />}
      <Text style={[styles.label, on && { color: color.white }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 15, paddingVertical: 8, borderRadius: 24, borderWidth: 1, borderColor: '#B9B3C2', backgroundColor: color.white },
  on: { backgroundColor: color.plum, borderColor: color.plum },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 1, borderColor: '#B9B3C2' },
  label: { flexShrink: 1, fontFamily: font.button, fontSize: 15, color: color.ink },
});
