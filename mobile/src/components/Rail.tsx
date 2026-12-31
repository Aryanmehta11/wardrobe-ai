import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Piece } from '../closet';
import { color, font } from '../look';
import { KINDS } from '../matching/catalog';
import { pieceName } from '../scan/draft';
import { Hanger } from './Art';
import Button from './Button';
import { Photo } from './Outfit';

/** The brass rail her clothes hang from. */
export function Rail({ children }: { children: React.ReactNode }) {
  return (
    <View>
      <View style={styles.rail} />
      {children}
    </View>
  );
}

/** One piece on the rail; tap to open it. */
export function Hanging({ piece, width, onOpen }: { piece: Piece; width: number; onOpen: (piece: Piece) => void }) {
  const { area } = KINDS[piece.kind];
  return (
    <Pressable role="button" aria-label={pieceName(piece)} onPress={() => onOpen(piece)} style={({ pressed }) => [styles.piece, { width }, pressed && { opacity: 0.8 }]}>
      <View style={{ height: 27, marginBottom: area === 'lower' ? -4 : -7 }}>{area !== 'footwear' && <Hanger clips={area === 'lower'} />}</View>
      <View style={[styles.photo, area === 'footwear' && { height: 70 }]}><Photo piece={piece} position="top" /></View>
      {/* Without a photo or a drawing of its own, only its name tells it apart. */}
      {!piece.photoPath && area === 'other' && <Text style={styles.name}>{pieceName(piece)}</Text>}
    </Pressable>
  );
}

type NewsProps = { notice: string; removed: Pick<Piece, 'kind' | 'colour'> | null; onUndo: () => void };

/** What just happened to her clothes, with a way back from removing one. */
export function News({ notice, removed, onUndo }: NewsProps) {
  return (
    <View aria-live="polite" collapsable={false}>
      {removed && (
        <View style={styles.removed}>
          <Text style={[styles.text, styles.gone]}>{pieceName(removed)} removed.</Text>
          <Button kind="quiet" label="Undo" onPress={onUndo} />
        </View>
      )}
      {notice !== '' && <Text style={[styles.text, styles.notice]}>{notice}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  rail: { position: 'absolute', top: 0, left: 0, right: 0, height: 8, borderBottomWidth: 2, borderBottomColor: '#8A5E14', backgroundColor: '#C08A2B' },
  piece: { alignItems: 'center', paddingTop: 3, paddingHorizontal: 6, paddingBottom: 12 },
  photo: { alignSelf: 'stretch', height: 116 },
  name: { paddingTop: 6, textAlign: 'center', fontFamily: font.button, fontSize: 14, color: color.ink },
  removed: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', margin: 20, marginBottom: 0, paddingLeft: 16, paddingVertical: 6, borderRadius: 20, backgroundColor: '#F6EFF4' },
  gone: { flexShrink: 1, textAlign: 'left' },
  text: { textAlign: 'center', fontFamily: font.text, fontSize: 17, lineHeight: 24, color: color.inkSoft },
  notice: { paddingHorizontal: 20, paddingTop: 16, fontFamily: font.button, color: color.plumDark },
});
