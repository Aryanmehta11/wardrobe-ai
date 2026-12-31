import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KurtiRail, Logo } from '../components/Art';
import Button from '../components/Button';
import { color, font, HEADING_MAX_SCALE } from '../look';
import type { SignInState } from '../session';

// Room the words and button need below the picture, at normal text size.
const WORDS_HEIGHT = 404;
const MESSAGE_HEIGHT = 60;

const MESSAGES = {
  idle: '',
  busy: '',
  offline: 'You seem to be offline, so check your internet and try again.',
  failed: "Google sign-in didn't work, so please try again.",
};

// Welcome back also has the way to clear the phone.
const CLEAR_HEIGHT = 70;

type Props = { returning?: string; state: SignInState; onSignIn: () => void; /** Erases what the last person left on this phone. */ onClear: () => Promise<void> };

/** Welcome, or Welcome back when `returning` holds her first name ('' if unknown). */
export default function SignInScreen({ returning, state, onSignIn, onClear }: Props) {
  const insets = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const busy = state === 'busy';
  const [asking, setAsking] = useState(false);
  const [notCleared, setNotCleared] = useState(false);
  const message = notCleared ? "Clearing didn't work, so please try again." : asking ? '' : MESSAGES[state];
  const clear = () => {
    setNotCleared(false);
    onClear().catch(() => setNotCleared(true));
  };

  // The picture gives way on short phones and with large text, so the button stays in reach.
  const words = (WORDS_HEIGHT + (returning === undefined ? 0 : asking ? 3 * CLEAR_HEIGHT : CLEAR_HEIGHT) + (message ? MESSAGE_HEIGHT : 0)) * fontScale;
  const artHeight = Math.min((width * 440) / 390, height - insets.top - insets.bottom - words);

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top, paddingBottom: insets.bottom + (returning === undefined ? 20 : 36) }]}>
        {artHeight >= 80 && <KurtiRail height={artHeight} />}
        {returning === undefined ? (
          <View style={[styles.words, styles.low]}>
            <View style={styles.brand}>
              <Logo size={40} />
              <Text style={styles.brandName} maxFontSizeMultiplier={HEADING_MAX_SCALE}>Wardrobe AI</Text>
            </View>
            <Text role="heading" textBreakStrategy="balanced" style={styles.heading} maxFontSizeMultiplier={HEADING_MAX_SCALE}>
              Find what goes with what you own
            </Text>
            <Text style={styles.lead}>Add a few clothes and Wardrobe AI starts pairing them up.</Text>
          </View>
        ) : (
          <View style={styles.words}>
            <Logo size={56} />
            <Text role="heading" style={[styles.heading, styles.back]} maxFontSizeMultiplier={HEADING_MAX_SCALE}>
              {returning ? `Welcome back, ${returning}` : 'Welcome back'}
            </Text>
            <Text style={styles.lead}>Please sign in again. Your closet is safe.</Text>
          </View>
        )}
        <View style={styles.action}>
          {/* Always present, so screen readers announce the message. Android ignores aria-live on Text, and drops a View that does nothing else unless told not to. */}
          <View aria-live="assertive" collapsable={false}>{message !== '' && <Text style={styles.message}>{message}</Text>}</View>
          {asking ? (
            <View style={{ gap: 12 }}>
              <Text style={styles.message}>This removes {returning ? `${returning}'s` : 'the'} clothes from this phone, and anything not saved yet. What is saved online stays there.</Text>
              <Button kind="onPlum" label="Clear this phone" onPress={clear} />
              <Button kind="onDark" label="Keep them" onPress={() => setAsking(false)} />
            </View>
          ) : <Button kind="onPlum" label={busy ? 'Signing in…' : 'Continue with Google'} busy={busy} onPress={onSignIn} />}
          {returning !== undefined && !asking && !busy && <View style={{ marginTop: 12 }}><Button kind="onDark" label="Not you? Clear this phone" onPress={() => setAsking(true)} /></View>}
          {returning === undefined && (
            <Text style={styles.privacy}>Only you and the app's owner can see your closet.</Text>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.plum },
  content: { flexGrow: 1 },
  words: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 30, paddingBottom: 26 },
  low: { justifyContent: 'flex-end', paddingTop: 16 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandName: { flexShrink: 1, fontFamily: font.heading, fontSize: 20, color: color.white },
  heading: { marginTop: 14, fontFamily: font.heading, fontSize: 42, lineHeight: 44, letterSpacing: -0.84, color: color.white },
  back: { fontSize: 40, letterSpacing: 0 },
  lead: { marginTop: 12, fontFamily: font.text, fontSize: 17, lineHeight: 24, color: color.onPlum },
  action: { paddingHorizontal: 24 },
  message: { marginBottom: 14, fontFamily: font.button, fontSize: 16, lineHeight: 22, color: color.white },
  privacy: { marginTop: 14, textAlign: 'center', fontFamily: font.text, fontSize: 14, lineHeight: 20, color: color.onPlum },
});
