import { StatusBar } from 'expo-status-bar';
import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Piece } from '../closet';
import { CameraIcon, EmptyRail, HeartIcon } from '../components/Art';
import Button from '../components/Button';
import Choice from '../components/Choice';
import NotForMe from '../components/NotForMe';
import { Panel, whyItWorks } from '../components/Outfit';
import { Hanging, News, Rail } from '../components/Rail';
import StatusStrip from '../components/StatusStrip';
import { capital, color, FAVOURITE_TINT, font, HEADING_MAX_SCALE, MOOD } from '../look';
import { MOODS, type Mood } from '../matching/catalog';
import { moodsFor, readyOutfit, type DislikedPair, type Outfit, type SavedOutfit } from '../matching/suggest';
import { pieceName, type Draft } from '../scan/draft';

type Props = {
  name: string;
  /** null while loading; 'unavailable' when they can't be loaded and this phone has no copy. */
  pieces: Piece[] | null | 'unavailable';
  disliked: DislikedPair[];
  saved: SavedOutfit[];
  /** A piece she scanned but hasn't saved. */
  waiting: Draft | null;
  /** What is happening to the photos she added; empty when there is nothing left to do. */
  photoNews: string;
  notice: string;
  /** The piece she just removed, while she can still undo it here. */
  removed: Piece | null;
  onScan: () => void;
  onContinue: () => void;
  onPhotos: () => void;
  onOpen: (piece: Piece) => void;
  onSeeAll: () => void;
  onDislike: (outfit: Outfit) => Promise<boolean>;
  onSwap: (outfit: Outfit) => void;
  onUndo: () => void;
};

export default function HomeScreen({ name, pieces, disliked, saved, waiting, photoNews, notice, removed, onScan, onContinue, onPhotos, onOpen, onSeeAll, onDislike, onSwap, onUndo }: Props) {
  const insets = useSafeAreaInsets();
  const [mood, setMood] = useState<Mood | 'favourites'>('office');
  const clothes = Array.isArray(pieces) && pieces.length ? pieces : null;
  const tint = !clothes ? color.tint : mood === 'favourites' ? FAVOURITE_TINT : MOOD[mood].tint;

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 12 }]}>
        <View style={[styles.top, { backgroundColor: tint }]}>
          <View style={[styles.header, { paddingTop: insets.top + 22 }]}>
            <Text role="heading" style={styles.title} maxFontSizeMultiplier={HEADING_MAX_SCALE}>
              {name ? `${name}'s closet` : 'Your closet'}
            </Text>
            <Button kind="main" label="Scan" icon={<CameraIcon color={color.white} />} onPress={onScan} />
          </View>
          {clothes ? (
            <>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={styles.moods}>
                <Pressable
                  role="button"
                  aria-label="Favourites"
                  aria-pressed={mood === 'favourites'}
                  accessibilityState={{ selected: mood === 'favourites' }}
                  onPress={() => setMood('favourites')}
                  style={[styles.heart, mood === 'favourites' && { backgroundColor: color.plum }]}
                >
                  <HeartIcon color={mood === 'favourites' ? color.white : color.plum} filled={mood === 'favourites'} />
                </Pressable>
                {MOODS.map((m) => <Choice key={m} label={capital(m)} on={m === mood} onPress={() => setMood(m)} />)}
              </ScrollView>
              <Ready clothes={clothes} mood={mood} disliked={disliked} saved={saved} onDislike={onDislike} onSwap={onSwap} />
            </>
          ) : (
            <View style={{ height: 22 }} />
          )}
        </View>
        {!clothes && <View style={{ marginTop: 32 }}><EmptyRail /></View>}
        {waiting && (
          <View style={styles.waiting}>
            <Text style={styles.text}>{pieceName(waiting) || 'One piece'} is waiting to be saved.</Text>
            <Button kind="main" label="Finish adding it" onPress={onContinue} />
          </View>
        )}
        {photoNews !== '' && (
          <View style={styles.waiting}>
            <View aria-live="polite" collapsable={false}><Text style={styles.text}>{photoNews}</Text></View>
            <Button kind={waiting ? 'outline' : 'main'} label="See your photos" onPress={onPhotos} />
          </View>
        )}
        <News notice={Array.isArray(pieces) ? notice : ''} removed={removed} onUndo={onUndo} />
        {clothes ? (
          <View style={{ flexGrow: 1 }}>
            <View style={styles.mine}>
              <Text role="heading" style={styles.mineTitle} maxFontSizeMultiplier={HEADING_MAX_SCALE}>My clothes</Text>
              <Button kind="quiet" label="See all" onPress={onSeeAll} />
            </View>
            <MoodRail clothes={clothes} mood={mood} onOpen={onOpen} />
          </View>
        ) : (
          <View style={styles.empty}>
            <Text role="heading" style={styles.emptyTitle} maxFontSizeMultiplier={HEADING_MAX_SCALE}>
              {pieces === null ? 'Opening your closet' : pieces === 'unavailable' ? "Your clothes can't be loaded right now" : 'Your closet is empty'}
            </Text>
            {pieces && (
              <Text style={styles.text}>
                {pieces === 'unavailable' ? 'They are safe. Check your internet and open the app again.' : 'Tap Scan to add your first piece.'}
              </Text>
            )}
          </View>
        )}
      </ScrollView>
      <StatusStrip color={tint} />
    </View>
  );
}

type ReadyProps = { clothes: Piece[]; mood: Mood | 'favourites'; disliked: DislikedPair[]; saved: SavedOutfit[]; onDislike: (outfit: Outfit) => Promise<boolean>; onSwap: (outfit: Outfit) => void };

/** One outfit from her own clothes, or what to do when there is none. */
function Ready({ clothes, mood, disliked, saved, onDislike, onSwap }: ReadyProps) {
  const outfit = useMemo(() => readyOutfit(clothes, mood === 'favourites' ? undefined : mood, disliked, saved), [clothes, mood, disliked, saved]);
  if (outfit) {
    return (
      <Panel title={mood === 'favourites' ? 'Your favourite' : MOOD[mood].ready} text={whyItWorks(outfit)} pieces={outfit.pieces}>
        <Button kind="white" label="Try other pieces" onPress={() => onSwap(outfit)} />
        <NotForMe outfit={outfit} onDislike={onDislike} />
      </Panel>
    );
  }
  if (mood === 'favourites') {
    if (!clothes.some(({ favourite }) => favourite) && saved.some(({ favourite }) => favourite)) {
      return <Panel title="Your favourites" text="Your favourite outfit isn't ready to wear right now. You can open it in Outfits." pieces={[]} />;
    }
    return clothes.some(({ favourite }) => favourite)
      ? <Panel title="Your favourites" text="Nothing in your closet makes an outfit with them yet. Scan more clothes to go with them." pieces={[]} />
      : <Panel title="No favourites yet" text="Open a piece and tap its heart to keep it here." pieces={[]} />;
  }
  const saidNo = disliked.some((pair) => pair.mood === mood);
  return (
    <Panel
      title={saidNo ? `No more ${mood} outfits yet` : `No ${mood} outfit yet`}
      text={`${MOOD[mood].scan} You can also open a piece you have and choose ${capital(mood)} in its details.`}
      pieces={[]}
    />
  );
}

/** The clothes that suit the mood, newest first. */
function MoodRail({ clothes, mood, onOpen }: { clothes: Piece[]; mood: Mood | 'favourites'; onOpen: (piece: Piece) => void }) {
  const shown = useMemo(
    () => clothes.filter((p) => (mood === 'favourites' ? p.favourite : p.fitsNow && moodsFor(p).includes(mood))),
    [clothes, mood],
  );
  if (!shown.length) return <EmptyRail />;
  return (
    <Rail>
      <FlatList
        key={mood} // a new mood starts from its first piece
        horizontal
        showsHorizontalScrollIndicator={false}
        data={shown}
        keyExtractor={({ id }) => id}
        renderItem={({ item }) => <Hanging piece={item} width={104} onOpen={onOpen} />}
        initialNumToRender={6}
      />
    </Rail>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.white },
  content: { flexGrow: 1 },
  top: { overflow: 'hidden', borderBottomLeftRadius: 28, borderBottomRightRadius: 28, backgroundColor: color.tint },
  header: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 20 },
  title: { flexShrink: 1, maxWidth: '100%', fontFamily: font.heading, fontSize: 32, lineHeight: 36, letterSpacing: -0.64, color: color.ink },
  moods: { gap: 6, paddingHorizontal: 20, paddingVertical: 12 },
  heart: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: color.white },
  mine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 20, paddingRight: 4, paddingTop: 8 },
  mineTitle: { fontFamily: font.heading, fontSize: 20, lineHeight: 26, color: color.ink },
  empty: { flexGrow: 1, alignItems: 'center', paddingHorizontal: 24, paddingVertical: 24, gap: 8 },
  emptyTitle: { textAlign: 'center', fontFamily: font.heading, fontSize: 24, lineHeight: 30, color: color.ink },
  text: { textAlign: 'center', fontFamily: font.text, fontSize: 17, lineHeight: 24, color: color.inkSoft },
  waiting: { margin: 20, marginBottom: 0, padding: 16, gap: 12, borderRadius: 20, backgroundColor: '#F6EFF4' },
});
