import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { FlatList, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Piece, Wish } from '../closet';
import { CameraIcon, Icon } from '../components/Art';
import Button from '../components/Button';
import { Bookmark, Look } from '../components/Outfit';
import { News } from '../components/Rail';
import { color, font, HEADING_MAX_SCALE, MOOD } from '../look';
import { MOOD_RULES, MOODS } from '../matching/catalog';
import { myntraLink, onePerPart } from '../matching/suggest';
import { useLargeText } from '../platform';
import { ideaName, shortName } from '../scan/draft';

type Props = {
  wishes: Wish[] | null | 'unavailable';
  /** True when this is only the phone's copy. */
  old: boolean;
  closet: Piece[];
  onBack: () => void;
  onScan: () => void;
  /** Answers with what went wrong, or '' once the server has it. */
  onWish: (wish: Wish, on: boolean) => Promise<string>;
};

/** Ideas to buy that she bookmarked, newest first. */
export default function WishlistScreen({ wishes, old, closet, onBack, onScan, onWish }: Props) {
  const insets = useSafeAreaInsets();
  const [removed, setRemoved] = useState<Wish | null>(null);
  const [notice, setNotice] = useState('');
  const list = Array.isArray(wishes) ? wishes : [];
  const change = async (wish: Wish, on: boolean) => {
    const problem = await onWish(wish, on);
    setNotice(problem);
    if (!problem) setRemoved(on ? null : wish);
  };
  const open = (wish: Wish) => Linking.openURL(myntraLink(wish.kind, wish.colour)).then(() => setNotice(''), () => setNotice("Myntra didn't open. Please try again."));

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <Pressable role="button" aria-label="Back" onPress={onBack} style={styles.icon}><Icon name="back" color={color.ink} /></Pressable>
        <Text role="heading" style={styles.title} maxFontSizeMultiplier={HEADING_MAX_SCALE}>Wishlist</Text>
      </View>
      <News
        notice={notice || (old && list.length ? "Your wishlist can't be reached, so this is the copy on your phone." : '')}
        removed={removed}
        onUndo={() => removed && void change(removed, true)}
      />
      <FlatList
        contentContainerStyle={styles.list}
        data={list}
        keyExtractor={({ kind, colour }) => `${colour} ${kind}`}
        renderItem={({ item }) => <Row wish={item} piece={closet.find(({ id }) => id === item.matchedId)} onOpen={() => void open(item)} onRemove={() => change(item, false)} />}
        ListEmptyComponent={
          <View style={{ gap: 8, paddingTop: 24 }}>
            <Text role="heading" style={styles.emptyTitle} maxFontSizeMultiplier={HEADING_MAX_SCALE}>
              {wishes === null ? 'Opening your wishlist' : wishes === 'unavailable' ? "Your wishlist can't be loaded right now" : 'Your wishlist is empty'}
            </Text>
            {wishes && (
              <Text style={[styles.text, { textAlign: 'center' }]}>
                {wishes === 'unavailable' ? 'It is safe. Check your internet and open the app again.' : 'When you see an idea you like, tap its bookmark to keep it here.'}
              </Text>
            )}
          </View>
        }
      />
      <View style={[styles.bottom, { paddingBottom: insets.bottom + 12 }]}>
        <Button kind="main" label="I bought one, scan it" icon={<CameraIcon color={color.white} />} onPress={onScan} />
      </View>
    </View>
  );
}

/** One idea; `piece` is the one it was suggested for, if she still has it. */
function Row({ wish, piece, onOpen, onRemove }: { wish: Wish; piece?: Piece; onOpen: () => void; onRemove: () => Promise<void> }) {
  const large = useLargeText();
  const name = ideaName(wish);
  // Worn with her own piece, unless that has since become the same part of an outfit.
  const worn = piece && onePerPart([piece, wish]).length === 2 ? [piece, wish] : [wish];
  const mood = MOODS.find((m) => MOOD_RULES[m].kinds.includes(wish.kind)) ?? 'casual';
  return (
    <View style={[styles.row, large && { flexDirection: 'column', alignItems: 'stretch' }]}>
      <View style={[styles.picture, { backgroundColor: MOOD[mood].tint }]}><Look arch pieces={worn} width={100} /></View>
      <View style={!large && { flex: 1 }}>
        <Text role="heading" style={styles.name} maxFontSizeMultiplier={large ? HEADING_MAX_SCALE : 1} /* beside the picture there is just room for "kolhapuris" */>{name}</Text>
        {piece && <Text style={styles.text}>For your {shortName(piece)}</Text>}
        <Pressable role="link" aria-label={`${name}, find it on Myntra`} onPress={onOpen} style={({ pressed }) => [styles.shop, pressed && { opacity: 0.8 }]}>
          <Text style={styles.shopText}>Find on Myntra</Text>
          <Icon name="leave" color={color.plum} size={16} />
        </Pressable>
      </View>
      <View style={large && styles.corner}><Bookmark idea={wish} on onPress={onRemove} /></View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.white },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 12, paddingRight: 20, paddingBottom: 12 },
  icon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontFamily: font.heading, fontSize: 24, lineHeight: 28, color: color.ink },
  list: { flexGrow: 1, paddingHorizontal: 20, paddingBottom: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#DEDBE3' },
  picture: { width: 124, height: 176, alignItems: 'center', justifyContent: 'flex-end', borderRadius: 20, overflow: 'hidden' },
  corner: { position: 'absolute', top: 12, right: 0 },
  name: { fontFamily: font.heading, fontSize: 22, lineHeight: 26, color: color.ink },
  text: { fontFamily: font.text, fontSize: 16, lineHeight: 22, color: '#5F5869' },
  shop: { alignSelf: 'flex-start', minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 6 },
  shopText: { flexShrink: 1, fontFamily: font.button, fontSize: 16, color: color.plum },
  bottom: { paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#DEDBE3' },
  emptyTitle: { textAlign: 'center', fontFamily: font.heading, fontSize: 24, lineHeight: 30, color: color.ink },
});
