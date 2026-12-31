import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { StatusBar } from 'expo-status-bar';
import React, { useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CloseIcon } from '../components/Art';
import Button from '../components/Button';
import { color, font, HEADING_MAX_SCALE } from '../look';
import { AT_ONCE } from '../usePhotos';

type Props = { title: string; scanning: boolean; onPhoto: (uri: string) => void; /** Given only when she can add more than one from her gallery. */ onPhotos?: (uris: string[]) => void; onClose: () => void };

export default function CameraScreen({ title, scanning, onPhoto, onPhotos, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const camera = useRef<CameraView>(null);
  const [permission, askPermission] = useCameraPermissions();
  const [message, setMessage] = useState('');

  const take = async () => {
    try {
      const photo = await camera.current?.takePictureAsync({ quality: 0.9 });
      if (photo) onPhoto(photo.uri);
    } catch {
      setMessage("The camera didn't take the photo, so please try again.");
    }
  };
  const choose = async () => {
    try {
      const { assets } = await ImagePicker.launchImageLibraryAsync({ mediaTypes: 'images', ...(onPhotos && { allowsMultipleSelection: true, selectionLimit: AT_ONCE }) });
      if (!assets) return;
      if (onPhotos) onPhotos(assets.map(({ uri }) => uri));
      else onPhoto(assets[0].uri);
    } catch {
      setMessage("That photo couldn't be opened, so please choose another.");
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 }]}>
      <StatusBar style="light" />
      <View style={styles.top}>
        <Pressable role="button" aria-label="Close" onPress={onClose} style={styles.close}>
          <CloseIcon color={color.white} />
        </Pressable>
        <Text role="heading" style={styles.title} maxFontSizeMultiplier={HEADING_MAX_SCALE}>{title}</Text>
        <View style={{ width: 48 }} />
      </View>
      <View style={styles.view}>
        {permission?.granted && !scanning && <CameraView ref={camera} style={StyleSheet.absoluteFill} facing="back" />}
        {permission && !permission.granted && !scanning && (
          <ScrollView contentContainerStyle={styles.ask}>
            <Text style={styles.hint}>Wardrobe AI needs the camera to photograph your clothes. You can also pick a photo from your gallery.</Text>
            <Button
              kind="onPlum"
              label={permission.canAskAgain ? 'Allow the camera' : 'Open settings'}
              onPress={() => void (permission.canAskAgain ? askPermission() : Linking.openSettings())}
            />
          </ScrollView>
        )}
        {scanning && <ActivityIndicator size="large" color={color.white} />}
      </View>
      <View aria-live="polite" collapsable={false} style={styles.hintBox}>
        <Text style={styles.hint}>
          {scanning ? 'Looking at your photo…' : message || 'Lay one piece flat, or hang it up, with some space around it.'}
        </Text>
      </View>
      <View style={styles.bottom}>
        <View style={styles.side}>{!scanning && <Button kind="onDark" label={onPhotos ? `Gallery, up to ${AT_ONCE}` : 'Gallery'} onPress={choose} />}</View>
        {permission?.granted && !scanning && (
          <Pressable role="button" aria-label="Take photo" onPress={take} style={styles.shutter}>
            <View style={styles.shutterInside} />
          </Pressable>
        )}
        <View style={styles.side} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.ink },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 12 },
  close: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: '#38323F' },
  title: { flexShrink: 1, textAlign: 'center', fontFamily: font.heading, fontSize: 20, color: color.white },
  view: { flex: 1, marginHorizontal: 16, borderRadius: 24, overflow: 'hidden', backgroundColor: '#2B2631', alignItems: 'center', justifyContent: 'center' },
  ask: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 20 },
  hintBox: { paddingHorizontal: 32, paddingTop: 14, minHeight: 62 },
  hint: { textAlign: 'center', fontFamily: font.text, fontSize: 16, lineHeight: 22, color: '#E4E0E8' },
  bottom: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 100, paddingHorizontal: 20 },
  side: { flex: 1 },
  shutter: { width: 76, height: 76, borderRadius: 38, borderWidth: 4, borderColor: color.white, padding: 5 },
  shutterInside: { flex: 1, borderRadius: 30, backgroundColor: color.white },
});
