import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../components/Art';
import Button from '../components/Button';
import Choice from '../components/Choice';
import StatusStrip from '../components/StatusStrip';
import { capital, color, font, HEADING_MAX_SCALE, SWATCH } from '../look';
import { KINDS, MOODS, type Area, type Colour, type Dressiness, type Kind } from '../matching/catalog';
import { changeKind, pieceName, type Draft } from '../scan/draft';

export const AREAS: Record<Area, string> = { upper: 'Tops', lower: 'Bottoms', full: 'Full outfits', footwear: 'Footwear', dupatta: 'Dupattas', other: 'More' };
const DRESSY: [Dressiness, string][] = [[1, 'Simple'], [2, 'Dressy'], [3, 'Heavy']];
const ALL_KINDS = Object.keys(KINDS) as Kind[];
const ALL_COLOURS = Object.keys(SWATCH) as Colour[];

type Props = { draft: Draft; saving: 'idle' | 'busy' | 'failed'; onChange: (draft: Draft) => void; onSave: () => void; onBack: () => void; /** The other way out: back to the camera, or leaving a saved piece as it was. */ onOther: () => void; saved?: boolean; /** The scanner wasn't sure, so saving also says it is right. */ checking?: boolean; photoPath?: string };

export default function CheckScreen({ draft, saving, onChange, onSave, onBack, onOther, saved = false, checking = false, photoPath }: Props) {
  const insets = useSafeAreaInsets();
  const { kind, colour, kinds, colours, patterned, accent, dressiness, moods, cutout } = draft;
  const [allKinds, setAllKinds] = useState(!kinds.length);
  const [allColours, setAllColours] = useState(!colours.length);
  const [area, setArea] = useState<Area>(kind ? KINDS[kind].area : 'upper');
  const shownKinds = allKinds ? ALL_KINDS.filter((k) => KINDS[k].area === area) : withChosen(kinds, kind);
  const shownColours = allColours ? ALL_COLOURS : withChosen(colours, colour);

  /** She opened a group and hasn't picked from it. Saving now would quietly keep the old kind. */
  const undecided = allKinds && !!kind && KINDS[kind].area !== area;

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        <View style={[styles.picture, { paddingTop: insets.top + 12 }]}>
          {cutout && <Image source={{ uri: cutout, cacheKey: photoPath }} style={styles.image} contentFit="contain" alt="Your piece" />}
          {saving !== 'busy' && <Pressable role="button" aria-label="Back" onPress={onBack} style={[styles.back, { top: insets.top + 12 }]}><Icon name="back" color={color.ink} /></Pressable>}
        </View>
        <View style={styles.details}>
          <Text role="heading" style={styles.title} maxFontSizeMultiplier={HEADING_MAX_SCALE}>{pieceName(draft) || 'What is it?'}</Text>
          {cutout && kind === 'swimwear' && <Text style={styles.note}>Swimwear is saved without its photo.</Text>}
          <Group title="Kind">
            {allKinds && (
              <View style={[styles.choices, styles.areas]}>
                {(Object.keys(AREAS) as Area[]).map((a) => <Choice key={a} label={AREAS[a]} on={a === area} onPress={() => setArea(a)} />)}
              </View>
            )}
            {shownKinds.map((k) => <Choice key={k} label={KINDS[k].label} on={k === kind} onPress={() => onChange(changeKind(draft, k))} />)}
            {!allKinds && <Choice label="Another kind" on={false} onPress={() => { setAllKinds(true); if (kind) setArea(KINDS[kind].area); }} />}
          </Group>
          <Group title="Main colour">
            {shownColours.map((c) => <Choice key={c} label={capital(c)} dot={SWATCH[c]} on={c === colour} onPress={() => onChange({ ...draft, colour: c })} />)}
            {!allColours && <Choice label="Another colour" on={false} onPress={() => setAllColours(true)} />}
          </Group>
          <Group title="Plain or patterned?">
            <Choice label="Plain" on={!patterned} onPress={() => onChange({ ...draft, patterned: false, accent: null })} />
            <Choice label="Patterned" on={patterned} onPress={() => onChange({ ...draft, patterned: true })} />
          </Group>
          {patterned && (
            <Group title="Colour in the pattern, if one stands out">
              {ALL_COLOURS.filter((c) => c !== colour).map((c) => (
                <Choice key={c} label={capital(c)} spoken={`${capital(c)} in the pattern`} dot={SWATCH[c]} on={c === accent} onPress={() => onChange({ ...draft, accent: c === accent ? null : c })} />
              ))}
            </Group>
          )}
          <Group title="How dressy?">
            {DRESSY.map(([value, label]) => <Choice key={value} label={label} on={value === dressiness} onPress={() => onChange({ ...draft, dressiness: value })} />)}
          </Group>
          <Group title="Wear it for">
            {MOODS.map((mood) => (
              <Choice
                key={mood}
                label={capital(mood)}
                on={moods.includes(mood)}
                onPress={() => onChange({ ...draft, moods: moods.includes(mood) ? moods.filter((m) => m !== mood) : [...moods, mood] })}
              />
            ))}
          </Group>
        </View>
      </ScrollView>
      <StatusStrip color="#F6EFF4" />
      <View style={[styles.bottom, { paddingBottom: insets.bottom + 12 }]}>
        <View aria-live="assertive" collapsable={false}>
          {saving === 'failed' && <Text style={styles.message}>It isn't saved yet. Check your internet and try again.</Text>}
        </View>
        {kind && colour && !undecided ? (
          <Button kind="main" label={saving === 'busy' ? 'Saving…' : checking ? 'Save details' : saved ? 'Save changes' : 'Save to my closet'} busy={saving === 'busy'} onPress={onSave} />
        ) : (
          <Text style={styles.missing}>Choose the kind and colour to save it.</Text>
        )}
        {saving !== 'busy' && <Button kind="quiet" label={saved ? 'Cancel' : 'Scan again'} onPress={onOther} />}
      </View>
    </View>
  );
}

/** The guesses, plus her own answer if it isn't one of them. */
function withChosen<T>(guesses: T[], chosen: T | null) {
  return chosen && !guesses.includes(chosen) ? [chosen, ...guesses] : guesses;
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <Text role="heading" style={styles.group}>{title}</Text>
      <View style={styles.choices}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.white },
  picture: { height: 320, paddingBottom: 16, backgroundColor: '#F6EFF4' },
  image: { flex: 1 },
  back: { position: 'absolute', left: 16, width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: color.white },
  details: { padding: 20, gap: 22 },
  title: { fontFamily: font.heading, fontSize: 28, lineHeight: 33, color: color.ink },
  note: { fontFamily: font.text, fontSize: 16, lineHeight: 22, color: color.inkSoft },
  group: { fontFamily: font.button, fontSize: 15, color: '#5F5869' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  areas: { width: '100%', paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: '#DEDBE3' },
  bottom: { paddingHorizontal: 20, paddingTop: 12, gap: 6, borderTopWidth: 1, borderTopColor: '#DEDBE3' },
  message: { textAlign: 'center', fontFamily: font.button, fontSize: 15, color: color.plumDark },
  missing: { textAlign: 'center', paddingVertical: 12, fontFamily: font.text, fontSize: 16, color: color.inkSoft },
});
