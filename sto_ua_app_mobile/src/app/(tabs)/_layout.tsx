import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';

import { colors, fonts } from '@/constants/design';
import { useAuth } from '@/hooks/use-auth';

type IconName = ComponentProps<typeof Ionicons>['name'];
type IconColor = ComponentProps<typeof Ionicons>['color'];

// The outline icon, filled while its tab is the current one.
const tabIcon = (name: IconName) =>
  function TabIcon({ color, size, focused }: { color: ColorValue; size: number; focused: boolean }) {
    const icon = (focused ? name : `${name}-outline`) as IconName;
    // The tab bar passes the tint colors set below, which are strings. React Native
    // 0.88's ColorValue also allows null and numbers, which Ionicons' type does not.
    return <Ionicons name={icon} size={size} color={color as IconColor} />;
  };

// Mirrors the header of the web app (frontend_ssr/src/components/Header.tsx):
// Головна is always there, Реєстрація/Вхід only when signed out, Профіль only
// when signed in. `href: null` keeps a route
// navigable but drops it from the tab bar.
export default function TabsLayout() {
  const { session, hydrated } = useAuth();
  const signedOut = hydrated && !session;
  const signedIn = hydrated && !!session;

  return (
    <Tabs
      backBehavior="history"
      // The web header's look: white, a hairline above, and the active item
      // in the accent, as the active menu link is.
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.paper },
        tabBarActiveTintColor: colors.accentDeep,
        tabBarInactiveTintColor: colors.textSubtle,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopWidth: 1,
          borderTopColor: colors.line,
        },
        tabBarLabelStyle: { fontFamily: fonts.bodyMedium, fontSize: 11 },
      }}>
      <Tabs.Screen
        name="index"
        options={{ title: 'Головна', tabBarIcon: tabIcon('home') }}
      />
      <Tabs.Screen
        name="sign_up"
        options={{
          title: 'Реєстрація',
          tabBarIcon: tabIcon('person-add'),
          href: signedOut ? undefined : null,
        }}
      />
      <Tabs.Screen
        name="login"
        options={{
          title: 'Вхід',
          tabBarIcon: tabIcon('log-in'),
          href: signedOut ? undefined : null,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Профіль',
          tabBarIcon: tabIcon('person'),
          href: signedIn ? undefined : null,
        }}
      />
      <Tabs.Screen
        name="confirm_phone"
        options={{ title: 'Підтвердження номеру', href: null }}
      />
    </Tabs>
  );
}
