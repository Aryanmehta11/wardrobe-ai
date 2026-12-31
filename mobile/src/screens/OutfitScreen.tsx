import { StatusBar } from 'expo-status-bar';
import React, { useMemo, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Piece } from '../closet';
import { Arch, Icon } from '../components/Art';
import Button from '../components/Button';
import KeepBar from '../components/KeepBar';
import { clothesNames, Look as Clothes, Photo } from '../components/Outfit';
import Row from '../components/Row';
import StatusStrip from '../components/StatusStrip';
import { capital, color, font, HEADING_MAX_SCALE, MOOD } from '../look';
import { KINDS, type Area } from '../matching/catalog';
import { wornWords } from '../matching/days';
import { findSaved, inOrder, onePerPart, swapParts, whyTogether, type SavedOutfit } from '../matching/suggest';
import { useLargeText } from '../platform';
import { pieceName } from '../scan/draft';
import type { Look } from '../useCloset';
import { AREAS } from './CheckScreen';

type Props = {
  start: Look;
  /** The piece she came from, which stays. */
  tapped?: string;
  /** The outfit she is changing; left out while she tries pieces in a suggestion. */
  outfit?: SavedOutfit;
  saved: SavedOutfit[];
  closet: Piece[];
  onBack: () => void;
  onSave: (look: Look, outfit?: SavedOutfit, name?: string | null) => Promise<string>;
  onWear: (look: Look, outfit?: SavedOutfit) => Promise<string>;
  onOpen: (outfit: SavedOutfit) => void;
  onDelete: (id: string) => Promise<string>;
};

const same = (pieces: Piece[], others: Piece[]) => pieces.length === others.length && pieces.every(({ id }) => others.some((p) => p.id === id));

/** One outfit, with her other clothes for each part of it. */
export default function OutfitScreen({ start, tapped, outfit, saved, closet, onBack, onSave, onWear, onOpen, onDelete }: Props) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const large = useLargeText();
  const { mood } = start;
  const [pieces, setPieces] = useState(() => onePerPart(start.pieces));
  /** What she typed, until it is saved. */
  const [typed, setTyped] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const parts = useMemo(() => {
    const first = (p: Piece) => Number(start.pieces.some(({ id }) => id === p.id)); // what she came with is easy to find again
    return swapParts(pieces, mood, closet, tapped).map(({ area, options }) => ({ area, options: options.sort((x, y) => first(y) - first(x)) }));
  }, [pieces, mood, closet, tapped, start]);

  const now = outfit ? outfit.pieces.flatMap((id) => closet.find((p) => p.id === id) ?? []) : start.pieces;
  const swapped = !same(pieces, now);
  /** She has since changed what one of its pieces is, so two are tops, or one is a jacket. */
  const broken = onePerPart(now).length < now.length;
  const has = (area: Area) => pieces.some((p) => KINDS[p.kind].area === area);
  const whole = has('full') || (has('upper') && has('lower'));
  const name = typed ?? outfit?.name ?? '';
  const changed = !!outfit && (swapped || name.trim() !== (outfit.name ?? ''));
  const look: Look = { mood, pieces, byHer: swapped };
  const found = findSaved(saved, look);
  const words = clothesNames(pieces);

  const pick = (piece: Piece) => {
    const { area } = KINDS[piece.kind];
    const rest = pieces.filter((p) => KINDS[p.kind].area !== area);
    const on = pieces.some(({ id }) => id === piece.id);
    // Shoes and a dupatta can come off again. The two main pieces make it an outfit.
    if (on && ((area !== 'footwear' && area !== 'dupatta') || rest.length < 2)) return;
    setProblem('');
    setPieces(on ? rest : inOrder([...rest, piece]));
  };
  const run = async (answer: Promise<string>) => {
    setBusy(true);
    const wrong = await answer;
    setProblem(wrong);
    setBusy(false);
    return !wrong;
  };
  const save = async () => {
    if (await run(onSave(look, outfit, name.trim() || null))) setTyped(null);
  };

  return (
    // The phone's keyboard covers the screen, so make room for the name she types.
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      <StatusBar style="dark" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 20 }}>
        <View style={[styles.top, { paddingTop: insets.top + 14, backgroundColor: MOOD[mood].tint }]}>
          <View style={styles.arch}><View style={[StyleSheet.absoluteFill, { top: insets.top + 14 }]}><Arch /></View></View>
          <Clothes pieces={pieces} width={Math.min(206, height * 0.25)} />
          <Pressable role="button" aria-label="Back" onPress={onBack} style={[styles.back, { top: insets.top + 12 }]}><Icon name="back" color={color.ink} /></Pressable>
        </View>
        <View style={styles.body}>
          <View style={{ gap: 4 }}>
            <Text role="heading" style={styles.title} maxFontSizeMultiplier={HEADING_MAX_SCALE}>{outfit ? outfit.name ?? words : 'Swap pieces'}</Text>
            {outfit && <Text style={styles.text}>For {MOOD[mood].occasion}. {wornWords(outfit.worn[0])}.</Text>}
            <View aria-live="polite" collapsable={false}>{(whole || !broken) && <Text style={styles.why}>{whyTogether(pieces, mood) || 'Your own choice.'}</Text>}</View>
            {broken && <Text style={styles.changed}>You changed what one of these pieces is, so it no longer fits in this outfit. Choose another and save.</Text>}
          </View>
          {parts.map(({ area, options }) => (
            <View key={area} style={{ gap: 8 }}>
              <Text role="heading" style={styles.part}>{area === 'upper' && KINDS[pieces[0].kind].area === 'full' ? 'Blouses' : AREAS[area]}</Text>
              <FlatList
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                style={{ marginHorizontal: -20 }}
                contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}
                data={options}
                extraData={pieces}
                keyExtractor={({ id }) => id}
                initialNumToRender={6}
                renderItem={({ item }) => {
                  const on = pieces.some(({ id }) => id === item.id);
                  return (
                    <Pressable
                      role="button" aria-label={pieceName(item)} aria-pressed={on} accessibilityState={{ selected: on }} disabled={busy} onPress={() => pick(item)}
                      style={[styles.option, { width: large ? 160 : (width - 56) / 3 }, on && styles.on]}
                    >
                      <View style={{ alignSelf: 'stretch', height: area === 'footwear' ? 40 : 78 }}><Photo piece={item} position="center" /></View>
                      <Text style={styles.optionText}>{capital(item.colour)}</Text>
                    </Pressable>
                  );
                }}
              />
            </View>
          ))}
          {!parts.length && <Text style={styles.text}>Scan more clothes to try other pieces here.</Text>}
          {outfit && (
            <View style={{ gap: 8 }}>
              <Text aria-hidden importantForAccessibility="no" style={styles.part}>Name</Text>
              <TextInput
                aria-label="Name" value={name} onChangeText={setTyped} editable={!busy} maxLength={40}
                placeholder="Such as Monday meeting" placeholderTextColor="#6F6878" returnKeyType="done" style={styles.input}
              />
            </View>
          )}
          {outfit && !asking && <Row icon="bin" label="Delete this outfit" onPress={() => setAsking(true)} />}
          {outfit && asking && (
            <View style={styles.asking}>
              <View style={{ gap: 6 }}>
                <Text role="heading" style={styles.ask} maxFontSizeMultiplier={HEADING_MAX_SCALE}>Delete this outfit?</Text>
                <Text style={styles.text}>The clothes stay in your closet.</Text>
              </View>
              <Button kind="main" label="Delete it" busy={busy} onPress={() => void run(onDelete(outfit.id))} />
              <Button kind="quiet" label="Keep it" onPress={() => setAsking(false)} />
            </View>
          )}
        </View>
      </ScrollView>
      <StatusStrip color={MOOD[mood].tint} />
      <View style={{ paddingHorizontal: 20 }} aria-live="assertive" collapsable={false}>{problem !== '' && <Text style={styles.problem}>{problem}</Text>}</View>
      {changed ? (
        <View style={[styles.bottom, { paddingBottom: insets.bottom + 12 }]}>
          {broken && !whole
            ? <Text style={styles.missing}>Choose a top and a bottom to save it.</Text>
            : <Button kind="main" label={busy ? 'Saving…' : 'Save changes'} busy={busy} onPress={() => void save()} />}
        </View>
      ) : (
        <KeepBar
          key={pieces.map(({ id }) => id).join()}
          look={look}
          saved={outfit ?? (found && (found.byHer || !swapped) ? found : undefined)} // one the app suggested can still be saved as her own
          onSave={onSave}
          onWear={onWear}
          onOpen={outfit ? undefined : onOpen}
        />
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.white },
  top: { alignItems: 'center', overflow: 'hidden', borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  arch: { position: 'absolute', top: 0, bottom: 0, width: 240 },
  back: { position: 'absolute', left: 16, width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: color.white },
  body: { paddingHorizontal: 20, paddingTop: 16, gap: 16 },
  title: { fontFamily: font.heading, fontSize: 24, lineHeight: 29, color: color.ink },
  text: { fontFamily: font.text, fontSize: 16, lineHeight: 22, color: '#5F5869' },
  why: { fontFamily: font.button, fontSize: 16, lineHeight: 22, color: color.ink },
  changed: { paddingTop: 4, fontFamily: font.button, fontSize: 15, lineHeight: 20, color: color.plumDark },
  missing: { textAlign: 'center', paddingVertical: 12, fontFamily: font.text, fontSize: 16, color: color.inkSoft },
  part: { fontFamily: font.button, fontSize: 15, color: '#5F5869' },
  option: { minHeight: 90, alignItems: 'center', justifyContent: 'space-between', gap: 6, paddingTop: 10, paddingBottom: 8, paddingHorizontal: 4, borderWidth: 2, borderColor: '#DEDBE3', borderRadius: 16, backgroundColor: color.white },
  on: { borderColor: color.plum, backgroundColor: '#F8E6EE' },
  optionText: { textAlign: 'center', fontFamily: font.button, fontSize: 14, color: color.ink },
  input: { minHeight: 52, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1, borderColor: '#8D8498', borderRadius: 14, fontFamily: font.text, fontSize: 16, color: color.ink },
  asking: { padding: 18, gap: 10, borderRadius: 20, backgroundColor: '#F6EFF4' },
  ask: { fontFamily: font.heading, fontSize: 20, lineHeight: 26, color: color.ink },
  problem: { paddingVertical: 8, textAlign: 'center', fontFamily: font.button, fontSize: 15, lineHeight: 20, color: color.plumDark },
  bottom: { paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#DEDBE3' },
});
