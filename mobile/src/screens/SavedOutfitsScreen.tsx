import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Piece } from '../closet';
import { HeartIcon, Icon } from '../components/Art';
import Choice from '../components/Choice';
import { clothesNames, Look } from '../components/Outfit';
import { capital, color, font, HEADING_MAX_SCALE, MOOD } from '../look';
import { MOODS, type Mood } from '../matching/catalog';
import { wornWords } from '../matching/days';
import type { SavedOutfit } from '../matching/suggest';
import { useLargeText } from '../platform';

type Props = {
  outfits: SavedOutfit[];
  closet: Piece[];
  /** 'unavailable' when they can't be loaded and this phone has no copy; 'old' when this is only the phone's copy. */
  state: 'loading' | 'unavailable' | 'old' | 'ready';
  /** What just happened, such as an outfit being deleted. */
  said: string;
  onOpen: (outfit: SavedOutfit) => void;
  onFavourite: (outfit: SavedOutfit) => void;
  onWishlist: () => void;
};

const TITLES = { loading: 'Opening your outfits', unavailable: "Your outfits can't be loaded right now", old: 'No outfits yet', ready: 'No outfits yet' };

/** Every outfit she saved, newest first. */
export default function SavedOutfitsScreen({ outfits, closet, state, said, onOpen, onFavourite, onWishlist }: Props) {
  const insets = useSafeAreaInsets();
  const large = useLargeText();
  const [mood, setMood] = useState<Mood | null>(null);
  const shown = outfits.filter((o) => !mood || o.mood === mood);
  const old = state === 'old' && outfits.length > 0;

  const header = (
    <>
      <View style={[styles.header, { marginTop: insets.top + 18 }]}>
        <Text role="heading" style={styles.title} maxFontSizeMultiplier={HEADING_MAX_SCALE}>Outfits</Text>
        <Pressable role="button" onPress={onWishlist} style={({ pressed }) => [styles.wishlist, pressed && { opacity: 0.8 }]}>
          <Icon name="bookmark" color={color.plum} />
          <Text style={styles.wishlistText}>Wishlist</Text>
        </Pressable>
      </View>
      <View aria-live="polite" collapsable={false}>
        {(said !== '' || old) && <Text style={styles.said}>{said || "Your outfits can't be reached, so this is the copy on your phone."}</Text>}
      </View>
      {outfits.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 0 }} contentContainerStyle={styles.moods}>
          <Choice label="All" on={!mood} onPress={() => setMood(null)} />
          {MOODS.map((m) => <Choice key={m} label={capital(m)} on={m === mood} onPress={() => setMood(m)} />)}
        </ScrollView>
      )}
    </>
  );

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      {!large && header}
      <FlatList
        key={large ? 'one' : 'two'} // a list can't change its columns
        numColumns={large ? 1 : 2}
        columnWrapperStyle={large ? undefined : { gap: 10 }}
        // In large text it would fill a small phone, so there it scrolls away with the list.
        ListHeaderComponent={large ? <View style={{ marginHorizontal: -20 }}>{header}</View> : null}
        contentContainerStyle={styles.list}
        data={shown}
        keyExtractor={({ id }) => id}
        renderItem={({ item }) => <Card outfit={item} closet={closet} large={large} onOpen={onOpen} onFavourite={onFavourite} />}
        ListEmptyComponent={
          outfits.length ? <Text style={styles.text}>No {mood} outfits saved yet.</Text> : (
            <View style={{ gap: 8, paddingTop: 24 }}>
              <Text role="heading" style={styles.emptyTitle} maxFontSizeMultiplier={HEADING_MAX_SCALE}>{TITLES[state]}</Text>
              {state !== 'loading' && (
                <Text style={styles.text}>{state === 'unavailable' ? 'They are safe. Check your internet and open the app again.' : 'Open a piece in your closet and tap Save on an outfit you like.'}</Text>
              )}
            </View>
          )
        }
      />
    </View>
  );
}

type CardProps = { outfit: SavedOutfit; closet: Piece[]; large: boolean; onOpen: (outfit: SavedOutfit) => void; onFavourite: (outfit: SavedOutfit) => void };

function Card({ outfit, closet, large, onOpen, onFavourite }: CardProps) {
  const { mood, favourite, worn } = outfit;
  const pieces = outfit.pieces.map((id) => closet.find((p) => p.id === id)!);
  const name = outfit.name ?? clothesNames(pieces);
  const when = wornWords(worn[0]);
  return (
    <View style={large ? { width: '100%' } : { width: '48.5%' }}>
      <Pressable role="button" aria-label={`${name}, ${when[0].toLowerCase()}${when.slice(1)}`} onPress={() => onOpen(outfit)} style={({ pressed }) => [{ gap: 8 }, pressed && { opacity: 0.8 }]}>
        <View style={[styles.picture, { backgroundColor: MOOD[mood].tint }]}><Look arch pieces={pieces} width={132} /></View>
        <View style={styles.words}>
          <Text style={styles.name}>{name}</Text>
          <Text style={styles.when}>{when}</Text>
        </View>
      </Pressable>
      <Pressable role="button" aria-label={`Favourite, ${name}`} aria-pressed={favourite} accessibilityState={{ selected: favourite }} onPress={() => onFavourite(outfit)} style={styles.heart}>
        <HeartIcon color={color.plum} filled={favourite} />
      </Pressable>
    </View>
  );
}

const PICTURE = 236;
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.white },
  header: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12, marginHorizontal: 20, marginBottom: 8 },
  wishlist: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 6 },
  wishlistText: { fontFamily: font.button, fontSize: 16, color: color.plum },
  title: { fontFamily: font.heading, fontSize: 34, lineHeight: 38, letterSpacing: -0.68, color: color.ink },
  said: { marginHorizontal: 20, marginVertical: 8, fontFamily: font.button, fontSize: 15, lineHeight: 20, color: color.plumDark },
  moods: { gap: 6, paddingHorizontal: 20, paddingTop: 4, paddingBottom: 14 },
  list: { flexGrow: 1, paddingHorizontal: 20, paddingBottom: 20, gap: 18 },
  picture: { height: PICTURE, alignItems: 'center', justifyContent: 'flex-end', borderRadius: 20, overflow: 'hidden' },
  words: { minHeight: 48, paddingRight: 44 },
  name: { fontFamily: font.button, fontSize: 16, lineHeight: 21, color: color.ink },
  when: { fontFamily: font.text, fontSize: 14, lineHeight: 19, color: '#5F5869' },
  heart: { position: 'absolute', right: -6, top: PICTURE + 4, width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { textAlign: 'center', fontFamily: font.heading, fontSize: 24, lineHeight: 30, color: color.ink },
  text: { textAlign: 'center', fontFamily: font.text, fontSize: 17, lineHeight: 24, color: color.inkSoft },
});
