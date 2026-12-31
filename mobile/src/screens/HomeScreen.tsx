import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CameraIcon, EmptyRail } from '../components/Art';
import Button from '../components/Button';
import type { Piece } from '../closet';
import { color, font, HEADING_MAX_SCALE, SWATCH } from '../look';
import { pieceName, type Draft } from '../scan/draft';

type Props = {
  name: string;
  /** null while loading; 'unavailable' when they can't be loaded and this phone has no copy. */
  pieces: Piece[] | null | 'unavailable';
  /** A piece she scanned but hasn't saved. */
  waiting: Draft | null;
  onScan: () => void;
  onContinue: () => void;
  onSignOut: () => Promise<void>;
};

export default function HomeScreen({ name, pieces, waiting, onScan, onContinue, onSignOut }: Props) {
  const insets = useSafeAreaInsets();
  const [message, setMessage] = useState('');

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
        {Array.isArray(pieces) && pieces.length ? (
          <View style={styles.pieces}>
            {pieces.map((piece) => (
              <View key={piece.id} style={styles.piece}>
                {piece.photo ? (
                  <Image source={{ uri: piece.photo }} style={styles.photo} resizeMode="contain" />
                ) : (
                  <View style={[styles.photo, styles.noPhoto, { backgroundColor: SWATCH[piece.colour] }]} />
                )}
                <Text style={styles.pieceName}>{pieceName(piece)}</Text>
              </View>
            ))}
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
  piece: { width: '50%', padding: 10, gap: 8 },
  photo: { height: 180 },
  noPhoto: { borderRadius: 20, borderWidth: 1, borderColor: '#DEDBE3' },
  pieceName: { textAlign: 'center', fontFamily: font.button, fontSize: 15, color: color.ink },
  message: { fontFamily: font.button, color: color.plumDark },
});
