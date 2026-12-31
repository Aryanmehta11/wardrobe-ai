import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CameraIcon, EmptyRail } from '../components/Art';
import Button from '../components/Button';
import { color, font, HEADING_MAX_SCALE } from '../look';

type Props = { name: string; onSignOut: () => Promise<void> };

export default function HomeScreen({ name, onSignOut }: Props) {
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
            onPress={() => setMessage('Scanning comes in the next update. Then you can add your first piece here.')}
          />
        </View>
        <View style={styles.rail}>
          <EmptyRail />
        </View>
        <View style={styles.empty}>
          <Text role="heading" style={styles.emptyTitle} maxFontSizeMultiplier={HEADING_MAX_SCALE}>Your closet is empty</Text>
          {/* On a View, because Android ignores aria-live on Text, and drops a View that does nothing else unless told not to. */}
          <View aria-live="polite" collapsable={false}>
            <Text style={[styles.text, message !== '' && styles.message]}>{message || 'Tap Scan to add your first piece.'}</Text>
          </View>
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
  message: { fontFamily: font.button, color: color.plumDark },
});
