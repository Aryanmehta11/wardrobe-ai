import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { canMatch, type Piece } from '../closet';
import { Arch, HeartIcon, Icon } from '../components/Art';
import Button from '../components/Button';
import { Photo } from '../components/Outfit';
import { color, font, HEADING_MAX_SCALE } from '../look';
import { KINDS } from '../matching/catalog';
import { pieceName } from '../scan/draft';

type Props = { piece: Piece; notice: string; onBack: () => void; onFavourite: () => void; onFits: () => void; onFix: () => void; onMatch: () => void; onRemove: () => void };

export default function PieceScreen({ piece, notice, onBack, onFavourite, onFits, onFix, onMatch, onRemove }: Props) {
  const insets = useSafeAreaInsets();
  const [asking, setAsking] = useState(false);
  const { kind, moods, favourite, fitsNow } = piece;
  const wearFor = moods.join(', ');
  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 16 }]}>
      <StatusBar style="dark" />
      <View style={[styles.picture, { paddingTop: insets.top + 20 }]}>
        <View style={styles.arch}>
          <Arch />
          <View style={styles.photo}><Photo piece={piece} position="center" /></View>
        </View>
        <View style={[styles.top, { top: insets.top + 12 }]}>
          <Pressable role="button" aria-label="Back" onPress={onBack} style={styles.round}><Icon name="back" color={color.ink} /></Pressable>
          <Pressable role="button" aria-label="Favourite" aria-pressed={favourite} accessibilityState={{ selected: favourite }} onPress={onFavourite} style={styles.round}>
            <HeartIcon color={color.plum} filled={favourite} />
          </Pressable>
        </View>
      </View>
      <View style={styles.details}>
        <Text role="heading" style={styles.title} maxFontSizeMultiplier={HEADING_MAX_SCALE}>{pieceName(piece)}</Text>
        <View aria-live="polite" collapsable={false}>
          {!fitsNow ? <Text style={styles.text}>Paused: not suggested until it fits again.</Text> : wearFor !== '' && <Text style={styles.text}>For {wearFor}</Text>}
        </View>
        <View aria-live="assertive" collapsable={false}>{notice !== '' && <Text style={styles.message}>{notice}</Text>}</View>
      </View>
      {asking ? (
        <View style={styles.actions}>
          <Text role="heading" style={styles.ask}>Remove this {KINDS[kind].label.toLowerCase()}?</Text>
          <Text style={styles.text}>You can undo this right after.</Text>
          <Button kind="main" label="Remove it" onPress={onRemove} />
          <Button kind="quiet" label="Keep it" onPress={() => setAsking(false)} />
        </View>
      ) : (
        <View style={styles.rows}>
          <Row icon="pencil" label="Fix details" onPress={onFix} />
          <Row icon="hanger" label="Doesn't fit right now" on={!fitsNow} onPress={onFits} />
          <Row icon="bin" label="I don't have this anymore" onPress={() => setAsking(true)} />
          {canMatch(piece) && <View style={styles.main}><Button kind="main" label="See what goes with it" onPress={onMatch} /></View>}
        </View>
      )}
    </ScrollView>
  );
}

type RowProps = { icon: 'pencil' | 'hanger' | 'bin'; label: string; onPress: () => void; /** Given only when the row switches something on and off. */ on?: boolean };

function Row({ icon, label, onPress, on }: RowProps) {
  const tone = icon === 'bin' ? '#A3202C' : on ? color.plum : color.ink;
  return (
    <Pressable role="button" aria-pressed={on} accessibilityState={on === undefined ? undefined : { selected: on }} onPress={onPress} style={[styles.row, on && styles.rowOn]}>
      <Icon name={icon} color={tone} />
      <Text style={[styles.rowText, { color: tone }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.white },
  content: { flexGrow: 1 },
  picture: { height: 380, alignItems: 'center', borderBottomLeftRadius: 28, borderBottomRightRadius: 28, backgroundColor: '#F4B49B' },
  arch: { flex: 1, width: 270 },
  photo: { flex: 1, marginTop: 56, marginBottom: 20, marginHorizontal: 32 },
  top: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' },
  round: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: color.white },
  details: { padding: 20, gap: 6 },
  title: { fontFamily: font.heading, fontSize: 28, lineHeight: 33, color: color.ink },
  text: { fontFamily: font.text, fontSize: 16, lineHeight: 22, color: '#5F5869' },
  message: { paddingTop: 8, fontFamily: font.button, fontSize: 15, color: color.plumDark },
  actions: { flexGrow: 1, paddingHorizontal: 20, gap: 8 },
  rows: { flexGrow: 1, paddingHorizontal: 20 },
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 4, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#DEDBE3' },
  rowOn: { backgroundColor: '#F8E6EE' },
  rowText: { flexShrink: 1, fontFamily: font.button, fontSize: 16 },
  main: { paddingTop: 20 },
  ask: { fontFamily: font.heading, fontSize: 20, lineHeight: 26, color: color.ink },
});
