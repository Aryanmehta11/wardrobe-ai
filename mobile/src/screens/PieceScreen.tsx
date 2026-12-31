import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { canMatch, type Piece } from '../closet';
import { Arch, HeartIcon, Icon } from '../components/Art';
import Button from '../components/Button';
import { Photo } from '../components/Outfit';
import Row from '../components/Row';
import StatusStrip from '../components/StatusStrip';
import { color, font, HEADING_MAX_SCALE } from '../look';
import { KINDS } from '../matching/catalog';
import { pieceName } from '../scan/draft';

type Props = {
  piece: Piece;
  notice: string;
  /** How many saved outfits use it; null when they can't be loaded. */
  usedIn: number | null;
  /** The server is still removing it. */
  removing: boolean;
  onBack: () => void;
  onFavourite: () => void;
  onFits: () => void;
  onFix: () => void;
  onPhoto: () => void;
  onMatch: () => void;
  onRemove: () => void;
};

const goToo = (usedIn: number | null) =>
  usedIn === null ? 'Any saved outfit that uses it will go too. '
    : usedIn === 1 ? 'The saved outfit that uses it will go too. '
      : usedIn ? `The ${usedIn} saved outfits that use it will go too. ` : '';

export default function PieceScreen({ piece, notice, usedIn, removing, onBack, onFavourite, onFits, onFix, onPhoto, onMatch, onRemove }: Props) {
  const insets = useSafeAreaInsets();
  const [asking, setAsking] = useState(false);
  const { kind, moods, favourite, fitsNow, needsCheck } = piece;
  const wearFor = moods.join(', ');
  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 16 }]}>
        <StatusBar style="dark" />
        <View style={[styles.picture, { paddingTop: insets.top + 20 }]}>
          <View style={styles.arch}>
            <Arch />
            <View style={styles.photo}><Photo piece={piece} position="center" /></View>
          </View>
          <View style={[styles.top, { top: insets.top + 12 }]}>
            <Pressable role="button" aria-label="Back" onPress={onBack} style={styles.round}><Icon name="back" color={color.ink} /></Pressable>
            <Pressable role="button" aria-label="Favourite" aria-pressed={favourite} accessibilityState={{ selected: favourite }} onPress={onFavourite} style={styles.round}>
              <HeartIcon color={color.plum} filled={favourite} />
            </Pressable>
          </View>
        </View>
        <View style={styles.details}>
          <Text role="heading" style={styles.title} maxFontSizeMultiplier={HEADING_MAX_SCALE}>{pieceName(piece)}</Text>
          <View aria-live="polite" collapsable={false}>
            {needsCheck ? <Text style={styles.text}>Not suggested until you check its details.</Text> : !fitsNow ? <Text style={styles.text}>Paused: not suggested until it fits again.</Text> : wearFor !== '' && <Text style={styles.text}>For {wearFor}</Text>}
          </View>
          <View aria-live="assertive" collapsable={false}>{notice !== '' && <Text style={styles.message}>{notice}</Text>}</View>
        </View>
        {asking || removing ? (
          <View style={styles.actions}>
            <Text role="heading" style={styles.ask}>Remove this {KINDS[kind].label.toLowerCase()}?</Text>
            <Text style={styles.text}>{goToo(usedIn)}You can undo this right after.</Text>
            <Button kind="main" label={removing ? 'Removing…' : 'Remove it'} busy={removing} onPress={onRemove} />
            {!removing && <Button kind="quiet" label="Keep it" onPress={() => setAsking(false)} />}
          </View>
        ) : (
          <View style={styles.rows}>
            <Row icon="pencil" label="Fix details" onPress={onFix} />
            {/* Swimwear is kept without a photo. */}
            {kind !== 'swimwear' && <Row icon="camera" label="Take a new photo" onPress={onPhoto} />}
            <Row icon="hanger" label="Doesn't fit right now" on={!fitsNow} onPress={onFits} />
            <Row icon="bin" label="I don't have this anymore" onPress={() => setAsking(true)} />
            {needsCheck && <View style={styles.main}><Button kind="main" label="Check the details" onPress={onFix} /></View>}
            {canMatch(piece) && <View style={styles.main}><Button kind="main" label="See what goes with it" onPress={onMatch} /></View>}
          </View>
        )}
      </ScrollView>
      <StatusStrip color="#F4B49B" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.white },
  content: { flexGrow: 1 },
  picture: { height: 380, alignItems: 'center', borderBottomLeftRadius: 28, borderBottomRightRadius: 28, backgroundColor: '#F4B49B' },
  arch: { flex: 1, width: 270 },
  photo: { flex: 1, marginTop: 56, marginBottom: 20, marginHorizontal: 32 },
  top: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' },
  round: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: color.white },
  details: { padding: 20, gap: 6 },
  title: { fontFamily: font.heading, fontSize: 28, lineHeight: 33, color: color.ink },
  text: { fontFamily: font.text, fontSize: 16, lineHeight: 22, color: '#5F5869' },
  message: { paddingTop: 8, fontFamily: font.button, fontSize: 15, color: color.plumDark },
  actions: { flexGrow: 1, paddingHorizontal: 20, gap: 8 },
  rows: { flexGrow: 1, paddingHorizontal: 20 },
  main: { paddingTop: 20 },
  ask: { fontFamily: font.heading, fontSize: 20, lineHeight: 26, color: color.ink },
});
