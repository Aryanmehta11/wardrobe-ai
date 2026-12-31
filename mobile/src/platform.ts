// Every difference between the phone and the browser version (which exists only for tests).
import * as WebBrowser from 'expo-web-browser';
import { AppState, Linking, Platform, useWindowDimensions } from 'react-native';

declare global {
  interface Window {
    testLargeText?: boolean;
  }
}

const isWeb = Platform.OS === 'web';

/** Where Google sends her back to. */
export const returnAddress = isWeb ? window.location.origin + window.location.pathname : 'wardrobeai://signed-in';

// In the browser, Google returns to this same page inside a popup: hand its address to the opener.
if (isWeb) WebBrowser.maybeCompleteAuthSession();

/**
 * Android can close the app while Google's page is open, or report the browser as closed
 * before the return link arrives. Listening for the link covers both.
 */
export function onReturnLink(use: (url: string) => void) {
  if (isWeb) return () => {};
  const check = (url: string | null) => {
    if (url?.startsWith(returnAddress)) use(url);
  };
  Linking.getInitialURL().then(check, () => {});
  const subscription = Linking.addEventListener('url', ({ url }) => check(url));
  return () => subscription.remove();
}

/** Browsers tell the Supabase library when the page is visible; on a phone we have to. */
export function onAppActive(use: (active: boolean) => void) {
  if (isWeb) return () => {};
  const subscription = AppState.addEventListener('change', (state) => use(state === 'active'));
  return () => subscription.remove();
}

/** True when her text size needs more room, so side-by-side things go under each other. Up to 1.2 they fit beside each other. Browsers have no such setting; tests say. */
export function useLargeText() {
  const { fontScale } = useWindowDimensions();
  return isWeb ? !!window.testLargeText : fontScale > 1.21; // Android sends 1.2 as 1.2000000477
}
