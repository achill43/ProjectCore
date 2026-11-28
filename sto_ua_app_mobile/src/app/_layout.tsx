// One import per face: a package's index pulls in every weight it has, about
// 13 MB of fonts in the bundle for the 8 faces the design uses.
import { FiraSansExtraCondensed_600SemiBold } from '@expo-google-fonts/fira-sans-extra-condensed/600SemiBold';
import { FiraSansExtraCondensed_700Bold } from '@expo-google-fonts/fira-sans-extra-condensed/700Bold';
import { IBMPlexMono_500Medium } from '@expo-google-fonts/ibm-plex-mono/500Medium';
import { IBMPlexMono_600SemiBold } from '@expo-google-fonts/ibm-plex-mono/600SemiBold';
import { IBMPlexSans_400Regular } from '@expo-google-fonts/ibm-plex-sans/400Regular';
import { IBMPlexSans_500Medium } from '@expo-google-fonts/ibm-plex-sans/500Medium';
import { IBMPlexSans_600SemiBold } from '@expo-google-fonts/ibm-plex-sans/600SemiBold';
import { IBMPlexSans_700Bold } from '@expo-google-fonts/ibm-plex-sans/700Bold';
import { useFonts } from 'expo-font';
import { DefaultTheme, Stack, ThemeProvider, type Theme } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { colors, fonts } from '@/constants/design';
import { AuthProvider } from '@/hooks/use-auth';

SplashScreen.preventAutoHideAsync();

// The design is light only, like the web app, so the navigation keeps the
// paper background whatever the system scheme is. Its fonts name the loaded
// faces with a normal weight: on Android a weight next to a custom family can
// fall back to the system font.
const NAVIGATION_THEME: Theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.accentDeep,
    background: colors.paper,
    card: colors.surface,
    text: colors.ink,
    border: colors.line,
  },
  fonts: {
    regular: { fontFamily: fonts.body, fontWeight: 'normal' },
    medium: { fontFamily: fonts.bodyMedium, fontWeight: 'normal' },
    bold: { fontFamily: fonts.bodySemi, fontWeight: 'normal' },
    heavy: { fontFamily: fonts.bodyBold, fontWeight: 'normal' },
  },
};

// The tab group holds every page that the web app shows under its header
// ("/" is Головна, as in frontend_ssr).
export default function RootLayout() {
  // Each weight is its own family (see constants/design.ts). The splash stays
  // up until they are in; a font that failed falls back to the system one.
  const [fontsLoaded, fontError] = useFonts({
    FiraSansExtraCondensed_600SemiBold,
    FiraSansExtraCondensed_700Bold,
    IBMPlexSans_400Regular,
    IBMPlexSans_500Medium,
    IBMPlexSans_600SemiBold,
    IBMPlexSans_700Bold,
    IBMPlexMono_500Medium,
    IBMPlexMono_600SemiBold,
  });

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <AuthProvider>
      <ThemeProvider value={NAVIGATION_THEME}>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper } }}>
          <Stack.Screen name="(tabs)" />
        </Stack>
        {/* The splash hides itself once this lays out, so it stays up
            while the fonts load above. */}
        <AnimatedSplashOverlay />
      </ThemeProvider>
    </AuthProvider>
  );
}
