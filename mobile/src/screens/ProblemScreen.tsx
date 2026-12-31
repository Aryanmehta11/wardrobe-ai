import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../components/Art';
import Button from '../components/Button';
import StatusStrip from '../components/StatusStrip';
import { color, font, HEADING_MAX_SCALE, NOT_SAVED } from '../look';

const REASONS = {
  dark: ["It's too dark to see the colour", 'Move near a window or turn on a light, then try again.'],
  nothing: ["I can't find any clothes here", 'Lay one piece on a plain surface, with some space around it.'],
  failed: ["That scan didn't work", 'Try again, or fill in the details yourself.'],
  'new photo': ['Use this photo?', 'It replaces the old one. Everything else stays the same.'],
} as const;

type Props = {
  why: keyof typeof REASONS;
  picture: string | null;
  saving?: 'idle' | 'busy' | 'failed';
  onBack: () => void;
  onRetake: () => void;
  onByHand?: () => void;
  /** For one of many photos she added: takes it off the list. */
  onLeaveOut?: () => void;
  /** For a new photo of a piece she already has. */
  onUse?: () => void;
  onKeepOld?: () => void;
};

/** What is wrong with a photo, or whether to use a new one, and what she can do next. */
export default function ProblemScreen({ why, picture, saving, onBack, onRetake, onByHand, onLeaveOut, onUse, onKeepOld }: Props) {
  const insets = useSafeAreaInsets();
  const [title, advice] = REASONS[why];
  const busy = saving === 'busy';
  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 20 }]}>
        <StatusBar style="light" />
        <View style={styles.top}>{!busy && <Pressable role="button" aria-label="Back" onPress={onBack} style={styles.back}><Icon name="back" color={color.white} /></Pressable>}</View>
        <View style={styles.picture}>{picture && <Image source={{ uri: picture }} style={styles.image} resizeMode="contain" />}</View>
        <View style={{ flexGrow: 1, gap: 10 }}>
          <Text role="heading" style={styles.title} maxFontSizeMultiplier={HEADING_MAX_SCALE}>{title}</Text>
          <Text style={styles.advice}>{why === 'failed' && onKeepOld ? 'Try again, or keep the old photo.' : advice}</Text>
          <View aria-live="assertive" collapsable={false}>{saving === 'failed' && <Text style={[styles.advice, { color: color.white }]}>{NOT_SAVED}</Text>}</View>
        </View>
        {onUse && <Button kind="onPlum" label={busy ? 'Saving…' : 'Use this photo'} busy={busy} onPress={onUse} />}
        {!busy && <Button kind={onUse ? 'onDark' : 'onPlum'} label="Take it again" onPress={onRetake} />}
        {onByHand && <Button kind="onDark" label="Fill in the details myself" onPress={onByHand} />}
        {onLeaveOut && <Button kind="onDark" label="Leave this photo out" onPress={onLeaveOut} />}
        {onKeepOld && !busy && <Button kind="onDark" label="Keep the old photo" onPress={onKeepOld} />}
      </ScrollView>
      <StatusStrip color={color.ink} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.ink },
  content: { flexGrow: 1, paddingHorizontal: 20, gap: 12 },
  top: { height: 48, marginHorizontal: -4 },
  back: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: '#38323F' },
  picture: { height: 300, marginBottom: 12, padding: 20, borderRadius: 24, backgroundColor: '#2B2631' },
  image: { flex: 1 },
  title: { fontFamily: font.heading, fontSize: 28, lineHeight: 33, color: color.white },
  advice: { fontFamily: font.text, fontSize: 17, lineHeight: 24, color: '#E4E0E8' },
});
