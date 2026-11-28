import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from '@/constants/design';
import { fileUrl } from '../services/api_service';

interface ProfilePhotoProps {
  // A stored photo_url ("/files/…"), a picked photo's local file ("file://…")
  // or none.
  src: string | null;
  // Shown on the accent circle when there is no photo; an icon otherwise.
  initials?: string;
  // `lg`: the profile card's, framed in white against the tinted panel.
  size?: 'md' | 'lg';
}

// The web app's ProfilePhoto: a round photo, or the initials on an accent
// circle when there is none.
export function ProfilePhoto({ src, initials, size = 'md' }: ProfilePhotoProps) {
  const style = [styles.photo, size === 'lg' ? styles.lg : styles.md];
  if (!src) {
    return (
      <View style={[style, styles.placeholder]} accessible accessibilityRole="image" accessibilityLabel="Фото профілю">
        {initials ? (
          <Text style={[styles.initials, size === 'lg' && styles.initialsLg]}>{initials}</Text>
        ) : (
          <Ionicons name="person" size={size === 'lg' ? 44 : 32} color={colors.ink} />
        )}
      </View>
    );
  }
  return (
    <Image
      source={{ uri: fileUrl(src) }}
      style={style}
      contentFit="cover"
      accessibilityLabel="Фото профілю"
    />
  );
}

export default ProfilePhoto;

const styles = StyleSheet.create({
  photo: {
    backgroundColor: colors.accent,
  },
  md: {
    width: 76,
    height: 76,
    borderRadius: 38,
  },
  lg: {
    width: 108,
    height: 108,
    borderRadius: 54,
    borderWidth: 4,
    borderColor: colors.surface,
  },
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    fontFamily: fonts.display,
    fontSize: 30,
    color: colors.ink,
  },
  initialsLg: {
    fontSize: 44,
  },
});
