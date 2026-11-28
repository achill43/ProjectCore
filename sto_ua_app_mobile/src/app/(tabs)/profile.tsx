import { SafeAreaView } from 'react-native-safe-area-context';

import { colors } from '@/constants/design';
import { useAuth } from '@/hooks/use-auth';
import ProfilePage from '@/pages/ProfilePage';

// The tab bar already sits above the bottom inset, so only the top is padded.
export default function ProfileScreen() {
  const { user } = useAuth();

  // ProfilePage loads the profile once, on mount, and a tab screen stays
  // mounted. Keyed by the user, it starts over after an expired session is
  // signed out and the user signs in again, instead of keeping the old error.
  // Not keyed by the token: renewing it must not reset a form being edited.
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.paper }}>
      <ProfilePage key={user?.id ?? 'signed-out'} />
    </SafeAreaView>
  );
}
