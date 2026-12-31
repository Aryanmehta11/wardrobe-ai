import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { KurtiRail } from '../components/Art';
import Row from '../components/Row';
import { color, FAVOURITE_TINT, font, HEADING_MAX_SCALE } from '../look';

type Props = { name: string; /** A scanned piece that isn't saved yet; signing out erases it. */ waiting: boolean; onSignOut: () => Promise<void> };

export default function ProfileScreen({ name, waiting, onSignOut }: Props) {
  const { width } = useWindowDimensions();
  const [message, setMessage] = useState('');
  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ paddingBottom: 20 }}>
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
          <Text style={styles.noteTitle}>{waiting ? "One piece isn't saved yet" : 'Your closet is backed up'}</Text>
          <Text style={styles.text}>{waiting ? 'Finish adding it in Closet first. Signing out throws it away.' : 'Sign in on a new phone and everything is there.'}</Text>
        </View>
        <View>
          <Row icon="door" label="Sign out" onPress={() => void onSignOut().catch(() => setMessage("Signing out didn't work, so please try again."))} />
        </View>
        {/* On a View, because Android ignores aria-live on Text, and drops a View that does nothing else unless told not to. */}
        <View aria-live="polite" collapsable={false}>{message !== '' && <Text style={styles.message}>{message}</Text>}</View>
      </View>
    </ScrollView>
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
  message: { fontFamily: font.button, fontSize: 15, lineHeight: 20, color: color.plumDark },
});
