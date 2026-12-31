import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CameraIcon, EmptyRail } from '../components/Art';
import Button from '../components/Button';
import Choice from '../components/Choice';
import type { Piece } from '../closet';
import { color, font, HEADING_MAX_SCALE, SWATCH } from '../look';
import { KINDS } from '../matching/catalog';
import { pieceName, type Draft } from '../scan/draft';

const FILTERS: Record<string, (piece: Piece) => boolean> = {
  All: () => true,
  Favourites: ({ favourite }) => favourite,
  Tops: ({ kind }) => KINDS[kind].area === 'upper',
  Bottoms: ({ kind }) => KINDS[kind].area === 'lower',
  'Full outfits': ({ kind }) => KINDS[kind].area === 'full',
  Footwear: ({ kind }) => KINDS[kind].area === 'footwear',
  More: ({ kind }) => ['dupatta', 'other'].includes(KINDS[kind].area),
};

type Props = {
  name: string;
  /** null while loading; 'unavailable' when they can't be loaded and this phone has no copy. */
  pieces: Piece[] | null | 'unavailable';
  /** A piece she scanned but hasn't saved. */
  waiting: Draft | null;
  notice: string;
  /** The piece she just removed, while she can still undo it here. */
  removed: Piece | null;
  onScan: () => void;
  onContinue: () => void;
  onOpen: (id: string) => void;
  onUndo: () => void;
  onSignOut: () => Promise<void>;
};

export default function HomeScreen({ name, pieces, waiting, notice, removed, onScan, onContinue, onOpen, onUndo, onSignOut }: Props) {
  const insets = useSafeAreaInsets();
  const [message, setMessage] = useState('');
  const [filter, setFilter] = useState('All');
  const shown = Array.isArray(pieces) ? pieces.filter(FILTERS[filter]) : [];

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 12 }]}>
        <View style={[styles.header, { paddingTop: insets.top + 22 }]}>
          <Text role="heading" style={styles.title} maxFontSizeMultiplier={HEADING_MAX_SCALE}>
            {name ? `${name}'s closet` : 'Your closet'}
          </Text>
          <Button
            kind="main"
            label="Scan"
            icon={<CameraIcon color={color.white} />}
            onPress={onScan}
          />
        </View>
        <View style={styles.rail}>
          <EmptyRail />
        </View>
        {waiting && (
          <View style={styles.waiting}>
            <Text style={styles.text}>{pieceName(waiting) || 'One piece'} is waiting to be saved.</Text>
            <Button kind="main" label="Finish adding it" onPress={onContinue} />
          </View>
        )}
        <View aria-live="polite" collapsable={false}>
          {removed && (
            <View style={styles.waiting}>
              <Text style={styles.text}>{pieceName(removed)} removed.</Text>
              <Button kind="quiet" label="Undo" onPress={onUndo} />
            </View>
          )}
          {notice !== '' && Array.isArray(pieces) && (
            <View style={styles.notice}>
              <Text style={[styles.text, styles.message]}>{notice}</Text>
            </View>
          )}
        </View>
        {Array.isArray(pieces) && pieces.length ? (
          <View style={{ flexGrow: 1 }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={styles.filters}>
              {Object.keys(FILTERS).map((name) => <Choice key={name} label={name} on={name === filter} onPress={() => setFilter(name)} />)}
            </ScrollView>
            <View style={styles.count}>
              <Text role="heading" style={styles.countText} maxFontSizeMultiplier={HEADING_MAX_SCALE}>{filter} {shown.length}</Text>
            </View>
            {!shown.length && (
              <Text style={styles.text}>
                {filter === 'Favourites' ? 'Open a piece and tap its heart to keep it here.' : 'Nothing here yet.'}
              </Text>
            )}
            <View style={styles.pieces}>
              {shown.map((piece) => (
                <Pressable key={piece.id} role="button" aria-label={pieceName(piece)} onPress={() => onOpen(piece.id)} style={styles.piece}>
                  {piece.photoPath ? (
                    <Image source={{ uri: piece.photo ?? undefined, cacheKey: piece.photoPath }} style={styles.photo} contentFit="contain" />
                  ) : (
                    <View style={[styles.photo, styles.noPhoto, { backgroundColor: SWATCH[piece.colour] }]} />
                  )}
                  <Text style={styles.pieceName}>{pieceName(piece)}</Text>
                </Pressable>
              ))}
            </View>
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
        {/* On a View, because Android ignores aria-live on Text, and drops a View that does nothing else unless told not to. */}
        <View aria-live="polite" collapsable={false}>
          {message !== '' && <Text style={[styles.text, styles.message]}>{message}</Text>}
        </View>
        <Button
          kind="quiet"
          label="Sign out"
          onPress={() => onSignOut().catch(() => setMessage("Signing out didn't work, so please try again."))}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.white },
  content: { flexGrow: 1 },
  header: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 20,
    paddingBottom: 22,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    backgroundColor: color.tint,
  },
  title: { flexShrink: 1, maxWidth: '100%', fontFamily: font.heading, fontSize: 32, lineHeight: 36, letterSpacing: -0.64, color: color.ink },
  rail: { marginTop: 32 },
  empty: { flexGrow: 1, alignItems: 'center', paddingHorizontal: 24, paddingVertical: 24, gap: 8 },
  emptyTitle: { textAlign: 'center', fontFamily: font.heading, fontSize: 24, lineHeight: 30, color: color.ink },
  text: { textAlign: 'center', fontFamily: font.text, fontSize: 17, lineHeight: 24, color: color.inkSoft },
  waiting: { margin: 20, marginBottom: 0, padding: 16, gap: 12, borderRadius: 20, backgroundColor: '#F6EFF4' },
  pieces: { flexGrow: 1, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'flex-start', padding: 10 },
  filters: { gap: 6, paddingHorizontal: 20, paddingTop: 16 },
  count: { paddingHorizontal: 20, paddingTop: 16 },
  countText: { fontFamily: font.heading, fontSize: 20, lineHeight: 26, color: color.ink },
  notice: { paddingHorizontal: 20, paddingTop: 16 },
  piece: { width: '50%', padding: 10, gap: 8 },
  photo: { height: 180 },
  noPhoto: { borderRadius: 20, borderWidth: 1, borderColor: '#DEDBE3' },
  pieceName: { textAlign: 'center', fontFamily: font.button, fontSize: 15, color: color.ink },
  message: { fontFamily: font.button, color: color.plumDark },
});
