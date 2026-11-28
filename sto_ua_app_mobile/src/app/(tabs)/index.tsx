import { SafeAreaView } from 'react-native-safe-area-context';

import { colors } from '@/constants/design';
import HomePage from '@/pages/HomePage';

// The tab bar already sits above the bottom inset, so only the top is padded.
export default function HomeScreen() {
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.paper }}>
      <HomePage />
    </SafeAreaView>
  );
}
