import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color, font } from '../look';
import type { List } from '../useCloset';
import { Icon, type IconName } from './Art';

const LONGEST_NAME = 8; // longer ones don't fit a third of a small phone in large text

/** The three main places, at the bottom of the screen. */
export default function Tabs({ list, name, onShow }: { list: List; name: string; onShow: (next: List) => void }) {
  const insets = useSafeAreaInsets();
  const tabs: [List, string, IconName][] = [
    ['closet', 'Closet', 'hanger'],
    ['outfits', 'Outfits', 'bookmark'],
    ['profile', name && name.length <= LONGEST_NAME ? name : 'You', 'person'],
  ];
  return (
    <View role="tablist" style={[styles.bar, { paddingBottom: insets.bottom + 8 }]}>
      {tabs.map(([to, label, icon]) => {
        const on = to === list || (to === 'closet' && list === 'clothes');
        const tone = on ? color.plum : '#5F5869';
        return (
          <Pressable key={to} role="tab" aria-selected={on} accessibilityState={{ selected: on }} onPress={() => onShow(to)} style={styles.tab}>
            <Icon name={icon} color={tone} />
            <Text style={[styles.label, { color: tone }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', paddingTop: 8, paddingHorizontal: 12, borderTopWidth: 1, borderTopColor: '#DEDBE3', backgroundColor: color.white },
  tab: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 3 },
  label: { fontFamily: font.button, fontSize: 12 },
});
