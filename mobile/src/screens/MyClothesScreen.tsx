import { StatusBar } from 'expo-status-bar';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, SectionList, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Piece } from '../closet';
import { CameraIcon, Icon } from '../components/Art';
import Button from '../components/Button';
import Choice from '../components/Choice';
import { Hanging, News, Rail } from '../components/Rail';
import { color, font, HEADING_MAX_SCALE } from '../look';
import { KINDS, type Area } from '../matching/catalog';
import { useLargeText } from '../platform';

const GROUPS: Record<string, Area[]> = { Tops: ['upper'], Bottoms: ['lower'], 'Full outfits': ['full'], Footwear: ['footwear'], More: ['dupatta', 'other'] };

type Props = { pieces: Piece[]; notice: string; removed: Piece | null; onBack: () => void; onScan: () => void; onOpen: (piece: Piece) => void; onUndo: () => void };

/** Everything she has, by category. */
export default function MyClothesScreen({ pieces, notice, removed, onBack, onScan, onOpen, onUndo }: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const perRail = useLargeText() ? 2 : 4;
  const [group, setGroup] = useState('All');
  const sections = useMemo(() => {
    const names = group === 'All' ? Object.keys(GROUPS) : [group];
    return names.map((title) => {
      const found = pieces.filter(({ kind }) => GROUPS[title].includes(KINDS[kind].area));
      const rails = Array.from({ length: Math.ceil(found.length / perRail) }, (_, i) => found.slice(i * perRail, (i + 1) * perRail));
      return { title, count: found.length, data: rails };
    }).filter(({ count }) => count);
  }, [pieces, group, perRail]);

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <View style={[styles.header, { paddingTop: insets.top + 14 }]}>
        <Pressable role="button" aria-label="Back" onPress={onBack} style={styles.back}><Icon name="back" color={color.ink} /></Pressable>
        <Text role="heading" style={styles.title} maxFontSizeMultiplier={HEADING_MAX_SCALE}>My clothes</Text>
        <Button kind="main" label="Scan" icon={<CameraIcon color={color.white} />} onPress={onScan} />
      </View>
      <News notice={notice} removed={removed} onUndo={onUndo} />
      <SectionList
        sections={sections}
        keyExtractor={([first]) => first.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
        renderSectionHeader={({ section }) => (
          <Text role="heading" style={styles.group} maxFontSizeMultiplier={HEADING_MAX_SCALE}>
            {section.title} <Text style={styles.count}>{section.count}</Text>
          </Text>
        )}
        renderItem={({ item }) => (
          <Rail>
            <View style={{ flexDirection: 'row' }}>
              {item.map((piece) => <Hanging key={piece.id} piece={piece} width={width / perRail} onOpen={onOpen} />)}
            </View>
          </Rail>
        )}
        ListHeaderComponent={
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.groups}>
            {['All', ...Object.keys(GROUPS)].map((name) => <Choice key={name} label={name} on={name === group} onPress={() => setGroup(name)} />)}
          </ScrollView>
        }
        ListEmptyComponent={<Text style={styles.empty}>Nothing here yet.</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.white },
  header: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4, paddingLeft: 8, paddingRight: 20 },
  back: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontFamily: font.heading, fontSize: 24, lineHeight: 30, color: color.ink },
  groups: { gap: 6, paddingHorizontal: 20, paddingVertical: 12 },
  group: { marginHorizontal: 20, marginTop: 12, marginBottom: 10, fontFamily: font.heading, fontSize: 20, lineHeight: 26, color: color.ink },
  count: { fontFamily: font.text, color: '#5F5869' },
  empty: { marginHorizontal: 20, marginTop: 24, textAlign: 'center', fontFamily: font.text, fontSize: 17, lineHeight: 24, color: color.inkSoft },
});
