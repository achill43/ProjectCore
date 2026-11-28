import axios from 'axios';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { ProfilePhoto } from '../components/ProfilePhoto';
import { Button, IconButton } from '../components/ui/button';
import { Alert, alertTextStyle, Card, Chip, PageHead, StateView } from '../components/ui/elements';
import { Field, Input } from '../components/ui/input';
import { colors, fonts, GUTTER, radius, shadows, type } from '../constants/design';
import { useAuth } from '../hooks/use-auth';
import api, {
  appendFile,
  getStoredAuth,
  IMAGE_UPLOAD_TIMEOUT_MS,
  multipartConfig,
  StoredAuth,
  toFormData,
  type FormDataFile,
} from '../services/api_service';
import { initials } from '../utils/format';
import { prepareImageForUpload } from '../utils/images';
import { formatPhoneNumber } from '../utils/phone';
import {
  SELECTABLE_USER_TYPES,
  USER_TYPE_LABELS,
  type UserType,
} from '../utils/userTypes';

export interface UserProfile {
  id: number;
  user_id: number;
  first_name: string;
  last_name: string;
  email: string;
  user_type: UserType;
  // A path on the API's host ("/files/…"), or null when there is no photo.
  photo_url: string | null;
}

interface UserProfileResponse {
  user_profile: UserProfile;
}

const EMPTY_FORM = {
  first_name: '',
  last_name: '',
  email: '',
};

// Mirrors frontend_ssr/src/views/Profile.tsx; the web edits the profile in a
// dialog, the app in a card on the same screen.
const ProfilePage = () => {
  const router = useRouter();
  const { signOut } = useAuth();
  const [auth, setAuth] = useState<StoredAuth>({ user: null, session: null });
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [globalError, setGlobalError] = useState('');
  // The picked photo, already re-encoded for upload; its local file is also
  // the preview. The saved photo is shown until another one is picked.
  const [photo, setPhoto] = useState<FormDataFile | null>(null);
  const [isPreparingPhoto, setIsPreparingPhoto] = useState(false);

  const [formData, setFormData] = useState(EMPTY_FORM);
  // Only a service station («Власник СТО») can add services, so the type is
  // chosen here, as in the web profile form.
  const [userType, setUserType] = useState<UserType>('user');

  const { user: current_user, session } = auth;
  // The form is shown to create a profile or to edit one.
  const isFormShown = !profile || isEditing;

  const handleChange = (name: keyof typeof EMPTY_FORM, value: string) => {
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // The web version reads session/user from redux; on mobile it lives in AsyncStorage,
  // so the auth read and the profile fetch happen in the same async pass.
  useEffect(() => {
    let cancelled = false;

    const fetchProfile = async () => {
      const stored = await getStoredAuth();
      if (cancelled) {
        return;
      }
      setAuth(stored);

      if (!stored.session || !stored.user) {
        setIsLoading(false);
        return;
      }

      try {
        const response = await api.get<UserProfileResponse>('/users/user_profile/');
        if (!cancelled) {
          setProfile(response.data.user_profile);
        }
      } catch (error) {
        if (cancelled) {
          return;
        }
        if (axios.isAxiosError(error) && error.response) {
          // 401: the session has expired and could not be renewed, and the
          // api_service interceptor has already signed out and opened the
          // sign-in screen.
          if (error.response.status !== 400 && error.response.status !== 401) {
            console.error('❌ Error fetching profile:', error.response.data);
            setGlobalError('Не вдалося завантажити профіль.');
          }
        } else {
          console.error('❌ Error fetching profile:', error);
          setGlobalError("Не вдалося з'єднатися з сервером.");
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    fetchProfile();

    return () => {
      cancelled = true;
    };
  }, []);

  const startEditing = () => {
    if (!profile) {
      return;
    }
    setGlobalError('');
    setPhoto(null);
    setFormData({
      first_name: profile.first_name,
      last_name: profile.last_name,
      email: profile.email,
    });
    setUserType(profile.user_type ?? 'user');
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setGlobalError('');
    setPhoto(null);
  };

  // The system photo picker needs no permission. A cancelled pick keeps the
  // photo picked before it.
  const handlePickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: 'images' });
    if (result.canceled) {
      return;
    }
    setIsPreparingPhoto(true);
    try {
      setPhoto(await prepareImageForUpload(result.assets[0]));
      setGlobalError('');
    } catch (error) {
      console.error('❌ Error preparing photo:', error);
      setGlobalError('Не вдалося обробити фото. Спробуйте інше.');
    } finally {
      setIsPreparingPhoto(false);
    }
  };

  const handleSubmit = async () => {
    setGlobalError('');
    if (!current_user) {
      return;
    }

    setIsSaving(true);
    try {
      const fields: Record<string, string | number> = {
        first_name: formData.first_name,
        last_name: formData.last_name,
        email: formData.email,
      };
      // Left out for an admin: the routes refuse "admin", and without the
      // field the backend keeps the current type.
      if (userType !== 'admin') {
        fields.user_type = userType;
      }

      const payload = toFormData(profile ? fields : { user_id: current_user.id, ...fields });
      // Without a new photo the part is left out, and the backend keeps the
      // saved one.
      if (photo) {
        await appendFile(payload, 'photo', photo);
      }
      const config = { ...multipartConfig, timeout: IMAGE_UPLOAD_TIMEOUT_MS };
      const response = profile
        ? await api.put<UserProfileResponse>('/users/user_profile/', payload, config)
        : await api.post<UserProfileResponse>('/users/user_profile/', payload, config);

      setProfile(response.data.user_profile);
      setIsEditing(false);
      setPhoto(null);
    } catch (error) {
      if (axios.isAxiosError(error) && error.response) {
        console.error('❌ Server error:', error.response.data);
        setGlobalError(error.response.data?.error_message || 'Помилка при збереженні профілю.');
      } else {
        console.error('❌ Error saving profile:', error);
        setGlobalError("Не вдалося з'єднатися з сервером.");
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    router.replace('/login');
  };

  if (!session || !current_user) {
    return (
      <ScrollView contentContainerStyle={styles.content}>
        <PageHead title="Профіль" />
        <Alert tone="warn">
          <Text style={alertTextStyle('warn')}>
            Щоб переглянути або створити профіль, спочатку{' '}
            <Text style={styles.link} onPress={() => router.push('/login')} accessibilityRole="link">
              увійдіть у систему
            </Text>
            .
          </Text>
        </Alert>
      </ScrollView>
    );
  }

  if (isLoading) {
    return <StateView loading text="Завантаження..." style={styles.flex} />;
  }

  const phone = formatPhoneNumber(current_user.phone_number);
  const fullName = profile ? `${profile.first_name} ${profile.last_name}`.trim() : '';
  const summary = (
    <Card raised style={styles.summary}>
      <View style={styles.summaryTop}>
        <View>
          <ProfilePhoto
            src={profile?.photo_url ?? null}
            initials={profile ? initials(profile.first_name, profile.last_name) : undefined}
            size="lg"
          />
          {profile && (
            <IconButton
              icon="pencil"
              variant="round"
              accessibilityLabel="Змінити фото"
              onPress={startEditing}
              style={styles.photoEdit}
            />
          )}
        </View>
        <View style={styles.identity}>
          <Text style={styles.name}>{fullName || 'Профіль не заповнено'}</Text>
          <Text style={styles.phone}>{phone}</Text>
        </View>
      </View>
      <View style={styles.summaryActions}>
        {profile && (
          <Button title="Редагувати профіль" variant="dark" icon="pencil" block onPress={startEditing} />
        )}
        <Button title="Вийти" variant="danger" icon="log-out-outline" block onPress={handleSignOut} />
      </View>
    </Card>
  );

  const form = (
    <Card style={styles.formCard}>
      <View style={styles.formHead}>
        <Text style={type.eyebrow}>{profile ? 'Редагування' : 'Новий профіль'}</Text>
        <Text style={type.sectionTitle} accessibilityRole="header">
          {profile ? 'Особисті дані' : 'Заповніть профіль'}
        </Text>
        {!profile && <Text style={type.help}>Додайте ім’я, email та адресу.</Text>}
      </View>

      <View style={styles.photoPicker}>
        <ProfilePhoto
          src={photo?.uri ?? profile?.photo_url ?? null}
          initials={initials(formData.first_name, formData.last_name) || undefined}
        />
        <View style={styles.photoActions}>
          <Button
            title={photo || profile?.photo_url ? 'Змінити фото' : 'Додати фото'}
            variant="secondary"
            size="sm"
            icon="image-outline"
            loading={isPreparingPhoto}
            onPress={handlePickPhoto}
          />
          {/* Hidden while another photo is prepared: that one would come
              back after the cancel. */}
          {photo && !isPreparingPhoto && (
            <Button title="Скасувати вибір" variant="ghost" size="sm" onPress={() => setPhoto(null)} />
          )}
        </View>
      </View>

      <Field label="Ім’я">
        <Input
          placeholder="Введіть ім’я"
          value={formData.first_name}
          onChangeText={(value) => handleChange('first_name', value)}
          textContentType="givenName"
          autoComplete="given-name"
          returnKeyType="next"
        />
      </Field>
      <Field label="Прізвище">
        <Input
          placeholder="Введіть прізвище"
          value={formData.last_name}
          onChangeText={(value) => handleChange('last_name', value)}
          textContentType="familyName"
          autoComplete="family-name"
          returnKeyType="next"
        />
      </Field>
      <Field label="Email">
        <Input
          placeholder="name@example.com"
          value={formData.email}
          onChangeText={(value) => handleChange('email', value)}
          keyboardType="email-address"
          textContentType="emailAddress"
          autoComplete="email"
          autoCapitalize="none"
          returnKeyType="done"
        />
      </Field>

      <Field label="Тип користувача" help="Додавати сервіси може лише власник СТО.">
        {userType === 'admin' ? (
          // Granted, not chosen, so there is nothing to pick here.
          <Text style={type.body}>{USER_TYPE_LABELS.admin}</Text>
        ) : (
          <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Тип користувача">
            {SELECTABLE_USER_TYPES.map((option) => (
              <Chip
                key={option}
                label={USER_TYPE_LABELS[option]}
                active={userType === option}
                onPress={() => setUserType(option)}
              />
            ))}
          </View>
        )}
      </Field>

      <View style={styles.formActions}>
        <Button
          title={isSaving ? 'Збереження...' : 'Зберегти профіль'}
          icon="checkmark"
          size="lg"
          block
          loading={isSaving}
          onPress={handleSubmit}
          // Until the picked photo is ready, it would be left out of the form.
          disabled={isPreparingPhoto}
        />
        {profile && (
          <Button
            title="Скасувати"
            variant="secondary"
            block
            onPress={handleCancelEdit}
            // The photo being prepared would be picked again after the cancel.
            disabled={isPreparingPhoto}
          />
        )}
      </View>
    </Card>
  );

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.flex}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag">
        <PageHead
          title="Профіль"
          aside={
            profile ? (
              <Text style={type.monoLabel}>Акаунт · {USER_TYPE_LABELS[profile.user_type] ?? profile.user_type}</Text>
            ) : undefined
          }
        />

        {!!globalError && <Alert tone="error">{globalError}</Alert>}

        {/* Editing replaces the whole view; a missing profile shows the
            card with the number and sign-out above the form. */}
        {!isEditing && summary}

        {isFormShown ? (
          form
        ) : (
          profile && (
            <>
              <Card style={styles.personal}>
                <Text style={type.sectionTitle} accessibilityRole="header">
                  Особисті дані
                </Text>
                <View>
                  <Fact label="Ім’я" value={profile.first_name} />
                  <Fact label="Прізвище" value={profile.last_name} />
                  <Fact label="Номер телефону" value={phone} />
                  <Fact label="Email" value={profile.email} />
                  <Fact label="Тип користувача" value={USER_TYPE_LABELS[profile.user_type] ?? profile.user_type} />
                </View>
              </Card>
            </>
          )
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

/** One line of the personal data: a mono label over its value. */
const Fact = ({ label, value }: { label: string; value: string }) => (
  <View style={styles.fact}>
    <Text style={type.monoLabel}>{label}</Text>
    <Text style={styles.factValue}>{value || '—'}</Text>
  </View>
);

export default ProfilePage;

const styles = StyleSheet.create({
  flex: { width: '100%', flex: 1 },
  content: {
    gap: 20,
    padding: GUTTER,
    paddingTop: 24,
    paddingBottom: 40,
  },
  link: {
    fontFamily: fonts.bodySemi,
    color: colors.accentDeep,
    textDecorationLine: 'underline',
  },
  summary: {
    overflow: 'hidden',
  },
  summaryTop: {
    gap: 16,
    padding: 24,
    backgroundColor: colors.accentSoft,
  },
  photoEdit: {
    position: 'absolute',
    left: 76,
    bottom: -2,
    width: 40,
    height: 40,
    backgroundColor: colors.surface,
    ...shadows.float,
  },
  identity: {
    gap: 6,
  },
  name: {
    fontFamily: fonts.display,
    fontSize: 36,
    lineHeight: 39,
    color: colors.ink,
  },
  phone: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.accentText,
  },
  summaryActions: {
    gap: 10,
    padding: 16,
  },
  personal: {
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 20,
    borderRadius: radius.xl,
  },
  fact: {
    gap: 4,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: colors.lineSoft,
  },
  factValue: {
    fontFamily: fonts.bodyMedium,
    fontSize: 16,
    color: colors.ink,
  },
  formCard: {
    gap: 16,
    paddingHorizontal: 16,
    paddingVertical: 20,
    borderRadius: radius.xl,
  },
  formHead: {
    gap: 4,
  },
  photoPicker: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  photoActions: {
    flex: 1,
    alignItems: 'flex-start',
    gap: 4,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  formActions: {
    gap: 10,
    marginTop: 4,
  },
});
