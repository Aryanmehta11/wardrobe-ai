import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { Image, ScrollView, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from '../components/Button';
import { color, font, HEADING_MAX_SCALE } from '../look';
import { pieceName, type Draft } from '../scan/draft';

type Props = { piece: Draft; onNext: () => void; onDone: () => void };

export default function SavedScreen({ piece, onNext, onDone }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: insets.top + 28, paddingBottom: insets.bottom + 16 }]}>
      <StatusBar style="dark" />
      <Text role="heading" style={styles.title} maxFontSizeMultiplier={HEADING_MAX_SCALE}>It's in your closet</Text>
      <Text style={styles.text}>{pieceName(piece)}, saved.</Text>
      {piece.cutout ? <Image source={{ uri: piece.cutout }} style={styles.image} resizeMode="contain" /> : null}
      <Button kind="main" label="Scan the next one" onPress={onNext} />
      <Button kind="quiet" label="Done" onPress={onDone} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F4B49B' },
  content: { flexGrow: 1, paddingHorizontal: 20, gap: 8, justifyContent: 'flex-end' },
  title: { fontFamily: font.heading, fontSize: 34, lineHeight: 38, color: color.ink },
  text: { fontFamily: font.text, fontSize: 17, lineHeight: 24, color: '#4A2F2A' },
  image: { flexGrow: 1, minHeight: 260, marginVertical: 20 },
});
