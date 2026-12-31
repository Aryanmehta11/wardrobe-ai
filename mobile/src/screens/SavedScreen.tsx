import { StatusBar } from 'expo-status-bar';
import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Piece, Wish } from '../closet';
import { CameraIcon } from '../components/Art';
import Button from '../components/Button';
import { Ideas, Look, Panel, whyItWorks, withYour } from '../components/Outfit';
import StatusStrip from '../components/StatusStrip';
import { color, font, HEADING_MAX_SCALE } from '../look';
import { startMood, suggest, type DislikedPair } from '../matching/suggest';
import { shortName } from '../scan/draft';

type Props = {
  piece: Piece;
  /** null when her other clothes can't be loaded. */
  closet: Piece[] | null;
  disliked: DislikedPair[];
  wishes: Wish[];
  onWish: (wish: Wish, on: boolean) => Promise<string>;
  onOpen: (piece: Piece) => void;
  onNext: () => void;
  onDone: () => void;
};

/** Straight after a scan: it is saved, and this is what it goes with. */
export default function SavedScreen({ piece, closet, disliked, wishes, onWish, onOpen, onNext, onDone }: Props) {
  const insets = useSafeAreaInsets();
  const { owned: [outfit], ideas } = useMemo(
    () => suggest(piece, closet ?? [], startMood(piece, closet ?? [], disliked), disliked),
    [piece, closet, disliked],
  );
  const title = outfit ? 'It goes with this' : ideas.length ? `${ideas.length} pieces that would go with it` : "It's in your closet";
  const noMatch = !outfit && ideas.length > 0 && closet;

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={{ paddingBottom: 20, gap: 16 }}>
        <View style={[styles.top, { paddingTop: insets.top + 24 }]}>
          <View style={styles.words}>
            <Text role="heading" style={styles.title} maxFontSizeMultiplier={HEADING_MAX_SCALE}>{title}</Text>
            <Text style={styles.text}>Your {shortName(piece)} is saved.{noMatch ? ' Nothing in your closet matches it yet.' : ''}</Text>
          </View>
          {outfit ? (
            <Panel title={withYour(outfit, piece.id)} text={whyItWorks(outfit)} pieces={outfit.pieces}>
              <Button kind="outline" label="See the outfit" onPress={() => onOpen(piece)} />
            </Panel>
          ) : (
            <View style={{ alignItems: 'center', paddingTop: 12 }}><Look arch pieces={[piece]} width={190} /></View>
          )}
        </View>
        {ideas.length > 0 && (
          <View style={styles.ideas}>
            {outfit && <Text role="heading" style={styles.group} maxFontSizeMultiplier={HEADING_MAX_SCALE}>You could also get</Text>}
            <Ideas piece={piece} ideas={ideas} wishes={wishes} onWish={onWish} />
          </View>
        )}
      </ScrollView>
      <StatusStrip color="#F4B49B" />
      <View style={[styles.bottom, { paddingBottom: insets.bottom + 12 }]}>
        <Button kind="main" label="Scan the next one" icon={<CameraIcon color={color.white} />} onPress={onNext} />
        <Button kind="quiet" label="Done" onPress={onDone} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.white },
  top: { overflow: 'hidden', borderBottomLeftRadius: 28, borderBottomRightRadius: 28, backgroundColor: '#F4B49B' },
  words: { paddingHorizontal: 20, gap: 4 },
  title: { fontFamily: font.heading, fontSize: 32, lineHeight: 36, letterSpacing: -0.64, color: color.ink },
  text: { fontFamily: font.text, fontSize: 16, lineHeight: 22, color: '#4A2F2A' },
  ideas: { paddingHorizontal: 20, gap: 10 },
  group: { fontFamily: font.heading, fontSize: 20, lineHeight: 26, color: color.ink },
  bottom: { paddingHorizontal: 20, paddingTop: 12, gap: 6, borderTopWidth: 1, borderTopColor: '#DEDBE3' },
});
