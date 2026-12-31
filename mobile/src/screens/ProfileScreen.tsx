import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { KurtiRail } from '../components/Art';
import Button from '../components/Button';
import Row from '../components/Row';
import StatusStrip from '../components/StatusStrip';
import { color, FAVOURITE_TINT, font, HEADING_MAX_SCALE } from '../look';
import { useLargeText } from '../platform';
import { savePhotos } from '../savePhotos';

const PHOTOS = { idle: 'Save my photos to this phone', busy: 'Saving your photos…', done: 'Photos saved to this phone' };

type Props = {
  name: string;
  /** How many scanned pieces and photos aren't saved yet; signing out erases them. */
  waiting: number;
  deleting?: 'asking' | 'busy';
  /** How deleting her account ended, when it didn't finish. */
  said: string;
  onSignOut: () => Promise<void>;
  onAskDelete: (asking: boolean) => void;
  onDelete: () => void;
};

export default function ProfileScreen({ name, waiting, deleting, said, onSignOut, onAskDelete, onDelete }: Props) {
  const { width } = useWindowDimensions();
  const large = useLargeText();
  const [message, setMessage] = useState('');
  const [photos, setPhotos] = useState<keyof typeof PHOTOS>('idle');
  const words = message || said;
  const save = async () => {
    setPhotos('busy');
    setMessage('');
    const answer = await savePhotos();
    setPhotos(answer.done ? 'done' : 'idle');
    setMessage(answer.said);
  };
  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ paddingBottom: 20 }}>
        <StatusBar style="dark" />
        <View style={styles.picture}><KurtiRail height={width * 1.13} /></View>
        <View style={styles.body}>
          <View style={styles.person}>
            {name !== '' && <View aria-hidden importantForAccessibility="no-hide-descendants" style={styles.letter}><Text style={styles.letterText} maxFontSizeMultiplier={HEADING_MAX_SCALE}>{name[0].toUpperCase()}</Text></View>}
            <View style={{ flex: 1, gap: 4 }}>
              <Text role="heading" style={styles.name} maxFontSizeMultiplier={HEADING_MAX_SCALE}>{name || 'You'}</Text>
              <Text style={styles.text}>Signed in with Google</Text>
            </View>
          </View>
          <View style={styles.note}>
            <Text style={styles.noteTitle}>{waiting > 1 ? `${waiting} photos aren't saved yet` : waiting ? "One piece isn't saved yet" : 'Your closet is backed up'}</Text>
            <Text style={styles.text}>{waiting ? `Finish adding ${waiting > 1 ? 'them' : 'it'} in Closet first. Signing out throws ${waiting > 1 ? 'them' : 'it'} away.` : 'Sign in on a new phone and everything is there.'}</Text>
          </View>
          {/* On a View, because Android ignores aria-live on Text, and drops a View that does nothing else unless told not to. */}
          <View aria-live="polite" collapsable={false} style={words === '' && { marginTop: -22 }}>{words !== '' && <Text style={styles.message}>{words}</Text>}</View>
          {deleting ? (
            <View style={[styles.note, styles.ask]}>
              <View style={{ gap: 6 }}>
                <Text role="heading" style={styles.askTitle} maxFontSizeMultiplier={HEADING_MAX_SCALE}>Delete everything?</Text>
                <Text style={styles.text}>Your clothes, photos and outfits will be deleted for good. This can't be undone.</Text>
              </View>
              <Button kind="danger" label={deleting === 'busy' ? 'Deleting…' : 'Delete my account'} busy={deleting === 'busy'} onPress={onDelete} />
              {deleting === 'asking' && <Button kind="quiet" label="Keep my closet" onPress={() => onAskDelete(false)} />}
            </View>
          ) : (
            <View>
              <Row icon="picture" label={PHOTOS[photos]} busy={photos === 'busy'} onPress={() => void save()} />
              <Row icon="door" label="Sign out" onPress={() => void onSignOut().catch(() => setMessage("Signing out didn't work, so please try again."))} />
              <Row icon="bin" label="Delete my account and closet" onPress={() => { setMessage(''); onAskDelete(true); }} />
            </View>
          )}
        </View>
      </ScrollView>
      {/* Only then is the page long enough to reach the clock. Otherwise it would hide the rail. */}
      {large && <StatusStrip color={FAVOURITE_TINT} />}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.white },
  picture: { height: 230, overflow: 'hidden', borderBottomLeftRadius: 28, borderBottomRightRadius: 28, backgroundColor: FAVOURITE_TINT },
  body: { paddingHorizontal: 20, paddingTop: 22, gap: 22 },
  person: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  letter: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: color.plum },
  letterText: { fontFamily: font.heading, fontSize: 32, color: color.white },
  name: { fontFamily: font.heading, fontSize: 30, lineHeight: 34, color: color.ink },
  text: { fontFamily: font.text, fontSize: 15, lineHeight: 21, color: '#5F5869' },
  note: { padding: 16, gap: 4, borderRadius: 16, backgroundColor: '#F6EFF4' },
  noteTitle: { fontFamily: font.button, fontSize: 16, lineHeight: 22, color: color.ink },
  ask: { padding: 18, gap: 14, borderRadius: 20 },
  askTitle: { fontFamily: font.heading, fontSize: 20, lineHeight: 26, color: color.ink },
  message: { fontFamily: font.button, fontSize: 15, lineHeight: 20, color: color.plumDark },
});
