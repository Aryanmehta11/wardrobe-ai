import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Piece } from '../closet';
import { CloseIcon, HeartIcon } from '../components/Art';
import Button from '../components/Button';
import { color, font, HEADING_MAX_SCALE, SWATCH } from '../look';
import { KINDS } from '../matching/catalog';
import { pieceName } from '../scan/draft';

type Props = { piece: Piece; notice: string; onBack: () => void; onFavourite: () => void; onFix: () => void; onRemove: () => void };

export default function PieceScreen({ piece, notice, onBack, onFavourite, onFix, onRemove }: Props) {
  const insets = useSafeAreaInsets();
  const [asking, setAsking] = useState(false);
  const { kind, colour, moods, favourite, photo, photoPath } = piece;
  const wearFor = moods.join(', ');
  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 16 }]}>
      <StatusBar style="dark" />
      <View style={[styles.picture, { paddingTop: insets.top + 12 }, !photoPath && { backgroundColor: SWATCH[colour] }]}>
        {photoPath && <Image source={{ uri: photo ?? undefined, cacheKey: photoPath }} style={{ flex: 1 }} contentFit="contain" />}
        <View style={[styles.top, { top: insets.top + 12 }]}>
          <Pressable role="button" aria-label="Close" onPress={onBack} style={styles.round}><CloseIcon color={color.ink} /></Pressable>
          <Pressable role="button" aria-label="Favourite" aria-pressed={favourite} accessibilityState={{ selected: favourite }} onPress={onFavourite} style={styles.round}>
            <HeartIcon color={color.plum} filled={favourite} />
          </Pressable>
        </View>
      </View>
      <View style={styles.details}>
        <Text role="heading" style={styles.title} maxFontSizeMultiplier={HEADING_MAX_SCALE}>{pieceName(piece)}</Text>
        {wearFor !== '' && <Text style={styles.text}>For {wearFor}</Text>}
        <View aria-live="assertive" collapsable={false}>{notice !== '' && <Text style={styles.message}>{notice}</Text>}</View>
      </View>
      {asking ? (
        <View style={styles.actions}>
          <Text role="heading" style={styles.ask}>Remove this {KINDS[kind].label.toLowerCase()}?</Text>
          <Text style={styles.text}>You can undo this right after.</Text>
          <Button kind="main" label="Remove it" onPress={onRemove} />
          <Button kind="quiet" label="Keep it" onPress={() => setAsking(false)} />
        </View>
      ) : (
        <View style={styles.actions}>
          <Button kind="main" label="Fix details" onPress={onFix} />
          <Button kind="quiet" label="I don't have this anymore" onPress={() => setAsking(true)} />
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.white },
  content: { flexGrow: 1 },
  picture: { height: 420, paddingBottom: 16, backgroundColor: '#F6EFF4' },
  top: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' },
  round: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: color.white },
  details: { flexGrow: 1, padding: 20, gap: 6 },
  title: { fontFamily: font.heading, fontSize: 28, lineHeight: 33, color: color.ink },
  text: { fontFamily: font.text, fontSize: 16, lineHeight: 22, color: '#5F5869' },
  message: { paddingTop: 8, fontFamily: font.button, fontSize: 15, color: color.plumDark },
  actions: { paddingHorizontal: 20, gap: 8 },
  ask: { fontFamily: font.heading, fontSize: 20, lineHeight: 26, color: color.ink },
});
