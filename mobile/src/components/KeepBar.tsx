import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color, font } from '../look';
import { dayOf, wornWords } from '../matching/days';
import type { SavedOutfit } from '../matching/suggest';
import { useLargeText } from '../platform';
import type { Look } from '../useCloset';
import Button from './Button';

type Props = {
  look: Look;
  /** The outfit she saved with these clothes, if any. */
  saved?: SavedOutfit;
  /** Both answer with what went wrong, or '' once the server has it. */
  onSave: (look: Look) => Promise<string>;
  onWear: (look: Look, saved?: SavedOutfit) => Promise<string>;
  /** Left out on the saved outfit itself. */
  onOpen?: (outfit: SavedOutfit) => void;
};

/** Wear it today, or save it for later. */
export default function KeepBar({ look, saved, onSave, onWear, onOpen }: Props) {
  const insets = useSafeAreaInsets();
  const large = useLargeText();
  const [busy, setBusy] = useState<'save' | 'wear' | null>(null);
  const [problem, setProblem] = useState('');
  const wearing = !!saved?.worn.includes(dayOf(new Date()));
  const run = async (what: 'save' | 'wear', answer: Promise<string>) => {
    setBusy(what);
    setProblem(await answer);
    setBusy(null);
  };
  const last = saved?.worn.length && !wearing ? ` ${wornWords(saved.worn[0])}.` : '';
  const words = problem || (saved && onOpen ? `Saved in Outfits.${last}` : '');

  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom + 12 }]}>
      <View aria-live="polite" collapsable={false}>{words !== '' && <Text style={[styles.words, problem !== '' && { color: color.plumDark }]}>{words}</Text>}</View>
      <View style={[styles.buttons, large && { flexDirection: 'column' }]}>
        <View aria-live="polite" collapsable={false} style={!large && { flex: 1 }}>
          {wearing
            ? <View style={styles.wearing}><Text style={styles.wearingText}>Wearing it today</Text></View>
            : <Button kind="main" label="Wear it today" busy={busy !== null} onPress={() => void run('wear', onWear(look, saved))} />}
        </View>
        {!saved && <Button kind="outline" label="Save" busy={busy !== null} onPress={() => void run('save', onSave(look))} />}
        {saved && onOpen && <Button kind="outline" label="Open it" onPress={() => onOpen(saved)} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { paddingHorizontal: 20, paddingTop: 12, gap: 8, borderTopWidth: 1, borderTopColor: '#DEDBE3', backgroundColor: color.white },
  words: { textAlign: 'center', fontFamily: font.button, fontSize: 15, lineHeight: 20, color: '#2E5A3C' },
  buttons: { flexDirection: 'row', gap: 8 },
  wearing: { minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, borderRadius: 24, backgroundColor: '#2E5A3C' },
  wearingText: { textAlign: 'center', fontFamily: font.button, fontSize: 16, color: color.white },
});
