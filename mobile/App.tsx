import { BricolageGrotesque_700Bold } from '@expo-google-fonts/bricolage-grotesque/700Bold';
import { Figtree_400Regular } from '@expo-google-fonts/figtree/400Regular';
import { Figtree_600SemiBold } from '@expo-google-fonts/figtree/600SemiBold';
import { useFonts } from 'expo-font';
import React from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { color } from './src/look';
import Closet from './src/screens/Closet';
import SignInScreen from './src/screens/SignInScreen';
import { useSession } from './src/session';

// No navigator yet: the session alone decides the screen, so Back has nowhere to return to.
export default function App() {
  const [loaded, fontError] = useFonts({ BricolageGrotesque_700Bold, Figtree_400Regular, Figtree_600SemiBold });
  const { view, signInState, signIn, signOut } = useSession();

  if ((!loaded && !fontError) || view.at === 'loading') {
    return <View style={{ flex: 1, backgroundColor: color.splash }} />;
  }
  return (
    <SafeAreaProvider>
      {view.at === 'home' ? (
        <Closet userId={view.userId} name={view.name} onSignOut={signOut} />
      ) : (
        <SignInScreen
          key={view.at}
          returning={view.at === 'welcome back' ? view.name : undefined}
          state={signInState}
          onSignIn={signIn}
          onClear={signOut}
        />
      )}
    </SafeAreaProvider>
  );
}
