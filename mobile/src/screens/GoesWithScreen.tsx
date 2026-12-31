import { StatusBar } from 'expo-status-bar';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Piece, Wish } from '../closet';
import { HeartIcon, Icon } from '../components/Art';
import Button from '../components/Button';
import Choice from '../components/Choice';
import KeepBar from '../components/KeepBar';
import NotForMe from '../components/NotForMe';
import { Ideas, Panel, whyItWorks, withYour } from '../components/Outfit';
import StatusStrip from '../components/StatusStrip';
import { capital, color, font, HEADING_MAX_SCALE, MOOD } from '../look';
import type { Mood } from '../matching/catalog';
import { findSaved, moodsFor, startMood, suggest, type DislikedPair, type Outfit, type SavedOutfit } from '../matching/suggest';
import { pieceName } from '../scan/draft';
import type { Look } from '../useCloset';

type Props = {
  piece: Piece;
  closet: Piece[];
  disliked: DislikedPair[];
  wishes: Wish[];
  onWish: (wish: Wish, on: boolean) => Promise<string>;
  saved: SavedOutfit[];
  /** The mood she left this screen in. */
  startsIn?: Mood;
  notice: string;
  onBack: () => void;
  onFavourite: () => void;
  onDetails: () => void;
  onDislike: (outfit: Outfit) => Promise<boolean>;
  onSwap: (outfit: Outfit) => void;
  onSave: (look: Look) => Promise<string>;
  onWear: (look: Look, saved?: SavedOutfit) => Promise<string>;
  onOpenOutfit: (outfit: SavedOutfit) => void;
};

/** What goes with one piece: her best outfit first, then ideas to buy. */
export default function GoesWithScreen({ piece, closet, disliked, wishes, onWish, saved, startsIn, notice, onBack, onFavourite, onDetails, onDislike, onSwap, onSave, onWear, onOpenOutfit }: Props) {
  const insets = useSafeAreaInsets();
  const [mood, setMood] = useState(() => startsIn ?? startMood(piece, closet, disliked, saved)!); // only pieces with a mood open here
  const { owned: [outfit], ideas } = useMemo(() => suggest(piece, closet, mood, disliked, saved), [piece, closet, mood, disliked, saved]);
  const saidNo = disliked.some((pair) => pair.mood === mood && [pair.a, pair.b].includes(piece.id));
  const { favourite } = piece;
  const look = outfit && { mood, pieces: outfit.pieces as Piece[] };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ paddingBottom: 20 }}>
        <StatusBar style="dark" />
        <View style={[styles.top, { paddingTop: insets.top + 14, backgroundColor: MOOD[mood].tint }]}>
          <View style={styles.header}>
            <Pressable role="button" aria-label="Back" onPress={onBack} style={styles.icon}><Icon name="back" color={color.ink} /></Pressable>
            <Text role="heading" style={styles.title} maxFontSizeMultiplier={HEADING_MAX_SCALE}>{pieceName(piece)}</Text>
            <Pressable role="button" aria-label="Favourite" aria-pressed={favourite} accessibilityState={{ selected: favourite }} onPress={onFavourite} style={styles.icon}>
              <HeartIcon color={color.plum} filled={favourite} />
            </Pressable>
            <Pressable role="button" aria-label="Details" onPress={onDetails} style={styles.icon}><Icon name="pencil" color={color.ink} /></Pressable>
          </View>
          {outfit ? (
            <Panel title={withYour(outfit, piece.id)} text={whyItWorks(outfit)} pieces={outfit.pieces}>
              <Button kind="white" label="Swap pieces" onPress={() => onSwap(outfit)} />
              <NotForMe outfit={outfit} onDislike={onDislike} />
            </Panel>
          ) : (
            <Panel
              title="Ideas to go with it"
              text={`Nothing ${saidNo ? 'else ' : ''}in your closet matches it for ${MOOD[mood].occasion}${saidNo ? '' : ' yet'}.`}
              pieces={[piece]}
            />
          )}
        </View>
        <View style={styles.body}>
          <View aria-live="assertive" collapsable={false}>{notice !== '' && <Text style={styles.notice}>{notice}</Text>}</View>
          {ideas.length > 0 && (
            <View style={{ gap: 10 }}>
              <Text role="heading" style={styles.group} maxFontSizeMultiplier={HEADING_MAX_SCALE}>{outfit ? 'You could also get' : 'You could get'}</Text>
              <Ideas key={mood} piece={piece} ideas={ideas} wishes={wishes} onWish={onWish} />
            </View>
          )}
          <View style={{ gap: 10 }}>
            <Text role="heading" style={styles.group} maxFontSizeMultiplier={HEADING_MAX_SCALE}>Not for you? Pick a mood</Text>
            <View style={styles.moods}>
              {moodsFor(piece).map((m) => <Choice key={m} label={capital(m)} on={m === mood} onPress={() => setMood(m)} />)}
            </View>
          </View>
        </View>
      </ScrollView>
      <StatusStrip color={MOOD[mood].tint} />
      {look && (
        <KeepBar key={`${mood} ${look.pieces.map(({ id }) => id)}`} look={look} saved={findSaved(saved, look)} onSave={onSave} onWear={onWear} onOpen={onOpenOutfit} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.white },
  top: { overflow: 'hidden', borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingBottom: 6 },
  icon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontFamily: font.heading, fontSize: 24, lineHeight: 28, color: color.ink },
  body: { paddingHorizontal: 20, paddingTop: 14, gap: 18 },
  group: { fontFamily: font.heading, fontSize: 20, lineHeight: 26, color: color.ink },
  moods: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  notice: { fontFamily: font.button, fontSize: 15, color: color.plumDark },
});
