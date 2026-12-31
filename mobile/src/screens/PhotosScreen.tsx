import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Piece } from '../closet';
import { Icon } from '../components/Art';
import Button from '../components/Button';
import { Photo } from '../components/Outfit';
import { color, font, HEADING_MAX_SCALE } from '../look';
import { useLargeText } from '../platform';
import { ideaName } from '../scan/draft';
import type { AddedPhoto } from '../usePhotos';

/** A photo on its way to her closet, or the piece it became. */
type Tile = { id: string; photo?: AddedPhoto; piece?: Piece };

/** The photos she added, then any other piece she still has to check. */
export function tilesOf(photos: AddedPhoto[], clothes: Piece[]): Tile[] {
  const added = photos.flatMap((photo): Tile[] => {
    if (photo.state !== 'saved') return [{ id: photo.id, photo }];
    const piece = clothes.find(({ id }) => id === photo.id);
    return piece ? [{ id: photo.id, piece }] : []; // she removed it since
  });
  const others = clothes.filter(({ id, needsCheck }) => needsCheck && !photos.some((p) => p.id === id));
  return [...added, ...others.map((piece) => ({ id: piece.id, piece }))];
}

const count = (n: number, thing: string) => `${n} ${thing}${n === 1 ? '' : 's'}`;
const waitingIn = (tiles: Tile[]) => tiles.filter(({ photo }) => photo?.state === 'waiting').length;
const notSaved = (n: number) => `${count(n, 'photo')} ${n === 1 ? "isn't" : "aren't"} saved yet. Check your internet and try again.`;

/** What Home says about her photos; empty when there is nothing left to do. */
export function photoNews(tiles: Tile[], working: boolean) {
  const waiting = waitingIn(tiles);
  const unclear = tiles.filter(({ photo }) => photo).length - waiting;
  const toCheck = tiles.filter(({ piece }) => piece?.needsCheck).length;
  return [
    waiting && (working ? `Still adding ${count(waiting, 'photo')}.` : notSaved(waiting)),
    unclear && `${count(unclear, 'photo')} ${unclear === 1 ? 'needs' : 'need'} another look.`,
    toCheck && `${count(toCheck, 'piece')} to check.`,
  ].filter(Boolean).join(' ');
}

const LABELS = { dark: 'Too dark, retake', nothing: 'No clothes found, retake', failed: "Didn't work, try again", private: 'Please check' };
const TONES = {
  ready: { back: '#F6EFF4', text: '#2E5A3C' },
  check: { back: '#FAEFD0', text: '#7A4B00' },
  waiting: { back: '#F6EFF4', text: '#5F5869' },
  problem: { back: '#FAE1E0', text: '#8F1D2A' },
};

type Props = {
  tiles: Tile[];
  /** False when these are only older pieces to check. */
  added: boolean;
  /** How many came with the photos she added last. */
  fresh: number;
  working: boolean;
  said: string;
  onBack: () => void;
  onOpen: (piece: Piece) => void;
  onCheck: (piece: Piece) => void;
  onProblem: (photo: AddedPhoto) => void;
  onRetry: () => void;
  onMore: () => void;
  onSeeAll: () => void;
};

/** How her added photos are doing, and which ones need her. */
export default function PhotosScreen({ tiles, added, fresh, working, said, onBack, onOpen, onCheck, onProblem, onRetry, onMore, onSeeAll }: Props) {
  const insets = useSafeAreaInsets();
  const columns = useLargeText() ? 2 : 3;
  const width = (useWindowDimensions().width - 40 - 10 * (columns - 1)) / columns;
  const waiting = waitingIn(tiles);
  const stuck = waiting > 0 && !working;
  const title = !tiles.length ? 'All done' : fresh ? `${count(fresh, 'photo')} added` : `${count(tiles.length, 'piece')} to check`;
  const words = stuck ? notSaved(waiting)
    : waiting ? 'Keep Wardrobe AI open until these are done. Ready ones are already in your closet.'
      : !tiles.length ? 'There is nothing left to check.'
        : added ? 'Ready ones are in your closet. Check the others now or later.'
          : "They are in your closet, but aren't suggested until you check them.";
  const press = ({ photo, piece }: Tile) => (photo ? onProblem(photo) : piece!.needsCheck ? onCheck(piece!) : onOpen(piece!));

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <Pressable role="button" aria-label="Back" onPress={onBack} style={styles.back}><Icon name="back" color={color.ink} /></Pressable>
        <Text role="heading" style={styles.title} maxFontSizeMultiplier={HEADING_MAX_SCALE}>{title}</Text>
      </View>
      <FlatList
        key={columns}
        numColumns={columns}
        data={tiles}
        extraData={stuck}
        keyExtractor={({ id }) => id}
        contentContainerStyle={styles.list}
        columnWrapperStyle={{ gap: 10 }}
        ListHeaderComponent={
          <View style={{ gap: 8, paddingBottom: 2 }}>
            <View aria-live="polite" collapsable={false} style={{ gap: 8 }}>
              <Text style={[styles.text, stuck && styles.message]}>{words}</Text>
              {said !== '' && <Text style={[styles.text, styles.message]}>{said}</Text>}
            </View>
            {stuck && <Button kind="outline" label="Try again" onPress={onRetry} />}
          </View>
        }
        renderItem={({ item, index }) => (
          <View style={{ width }}>
            <PhotoTile tile={item} number={index + 1} stuck={stuck} onPress={() => press(item)} />
          </View>
        )}
      />
      <View style={[styles.bottom, { paddingBottom: insets.bottom + 12 }]}>
        <Button kind="main" label="See my clothes" onPress={onSeeAll} />
        <Button kind="quiet" label="Add more photos" onPress={onMore} />
      </View>
    </View>
  );
}

function PhotoTile({ tile: { photo, piece }, number, stuck, onPress }: { tile: Tile; number: number; stuck: boolean; onPress: () => void }) {
  const waiting = photo?.state === 'waiting';
  const tone = TONES[piece ? (piece.needsCheck ? 'check' : 'ready') : waiting ? 'waiting' : photo?.state === 'private' ? 'check' : 'problem'];
  const name = piece ? ideaName(piece) : waiting ? 'New photo' : `Photo ${number}`;
  const label = piece ? (piece.needsCheck ? 'Please check' : 'Ready') : waiting ? (stuck ? 'Not saved yet' : 'Still working') : LABELS[photo!.state as keyof typeof LABELS];
  const inside = (
    <>
      <View style={[styles.picture, { backgroundColor: tone.back }]}>
        {piece
          ? <Photo piece={piece} position="center" />
          : <Image source={{ uri: photo!.photo ?? undefined }} style={[styles.image, waiting && { opacity: 0.4 }]} contentFit="contain" />}
        {waiting && !stuck && <ActivityIndicator color={color.plum} style={StyleSheet.absoluteFill} />}
      </View>
      <Text style={styles.name}>{name}</Text>
      <Text style={[styles.label, { color: tone.text }]}>{label}</Text>
    </>
  );
  const spoken = `${name}, ${label}`;
  // Nothing to tap until it has been looked at.
  if (waiting) return <View accessible role="img" aria-label={spoken} style={styles.tile}>{inside}</View>;
  return <Pressable role="button" aria-label={spoken} onPress={onPress} style={({ pressed }) => [styles.tile, pressed && { opacity: 0.8 }]}>{inside}</Pressable>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.white },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 12, paddingRight: 20, paddingBottom: 12 },
  back: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontFamily: font.heading, fontSize: 24, lineHeight: 28, color: color.ink },
  list: { gap: 16, paddingHorizontal: 20, paddingBottom: 20 },
  text: { fontFamily: font.text, fontSize: 16, lineHeight: 22, color: '#5F5869' },
  message: { fontFamily: font.button, color: color.plumDark },
  tile: { gap: 6 },
  picture: { height: 128, padding: 12, borderRadius: 16 },
  image: { flex: 1 },
  name: { fontFamily: font.button, fontSize: 15, lineHeight: 18, color: color.ink },
  label: { fontFamily: font.button, fontSize: 14, lineHeight: 19 },
  bottom: { paddingHorizontal: 20, paddingTop: 12, gap: 6, borderTopWidth: 1, borderTopColor: '#DEDBE3' },
});
