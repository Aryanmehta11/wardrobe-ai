import React from 'react';
import { View, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Keeps the phone's clock and icons readable when a page scrolls under them. Goes after the page's ScrollView. */
export default function StatusStrip({ color }: { color: ColorValue }) {
  const { top } = useSafeAreaInsets();
  return <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: top, backgroundColor: color, pointerEvents: 'none' }} />;
}
