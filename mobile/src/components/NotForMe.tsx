import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { color, font, NOT_SAVED } from '../look';
import type { Outfit } from '../matching/suggest';
import Button from './Button';

/** Says no to an outfit. The next one only shows once the answer is saved, so a second tap can't skip one. */
export default function NotForMe({ outfit, onDislike }: { outfit: Outfit; onDislike: (outfit: Outfit) => Promise<boolean> }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<Outfit | null>(null);
  const press = async () => {
    setBusy(true);
    setFailed((await onDislike(outfit)) ? null : outfit);
    setBusy(false);
  };
  return (
    <View style={{ gap: 8 }}>
      <Button kind="outline" label="Not for me" busy={busy} onPress={press} />
      <View aria-live="assertive" collapsable={false}>{failed === outfit && <Text style={styles.failed}>{NOT_SAVED}</Text>}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  failed: { fontFamily: font.button, fontSize: 15, lineHeight: 20, color: color.plumDark },
});
