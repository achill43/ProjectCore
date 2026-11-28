import { Ionicons } from '@expo/vector-icons';
import { isAxiosError } from 'axios';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Keyboard, StyleSheet, Text, View } from 'react-native';
import type { TextInputInstance } from 'react-native';

import { AuthFooter, AuthFormHead, authFormStyles, AuthShell, AuthSteps } from '../components/auth-shell';
import { CarTop } from '../components/blueprints';
import { Button } from '../components/ui/button';
import { Alert } from '../components/ui/elements';
import { Field, Input, PasswordInput } from '../components/ui/input';
import { colors, fonts, radius } from '../constants/design';
import api from '../services/api_service';
import { formatPhoneNumber, PHONE_MASK_LENGTH, stripPhoneNumberMask } from '../utils/phone';

// Mirrors frontend_ssr/src/views/SignUp.tsx.
const SignUpPage = () => {
  const [phone_number, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [r_password, setRPassword] = useState('');
  const [mismatch, setMismatch] = useState(false);
  const [error, setError] = useState('');
  // Кожна реєстрація надсилає платний код у Telegram, тож повторне натискання,
  // поки запит іде, нічого не відправляє. Ref — бо "done" на клавіатурі й
  // кнопка можуть спрацювати ще до того, як кнопка стане неактивною.
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);

  const router = useRouter();

  // Посилання на наступні поля для переходу по кнопці "Next"
  const passwordInputRef = useRef<TextInputInstance>(null);
  const rPasswordInputRef = useRef<TextInputInstance>(null);

  // The mismatch message goes once the user starts fixing either password.
  const changePassword = (value: string) => {
    setPassword(value);
    setMismatch(false);
  };
  const changeRPassword = (value: string) => {
    setRPassword(value);
    setMismatch(false);
  };

  const handleSubmit = async () => {
    Keyboard.dismiss();
    if (isSubmittingRef.current) {
      return;
    }
    setError('');
    if (password !== r_password) {
      setMismatch(true);
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    try {
      await api.post('/users/sign_up/', {
        phone_number: stripPhoneNumberMask(phone_number),
        password,
        r_password,
      });
      // Carry the number over so the confirmation form is prefilled and the
      // user does not retype what they just entered.
      router.push({
        pathname: '/confirm_phone',
        params: { phone_number },
      });
    } catch (err) {
      if (isAxiosError(err) && err.response) {
        console.error('❌ Server error:', err.response.data);
        setError(err.response.data?.error_message ?? 'Не вдалося зареєструватися.');
      } else {
        console.error('❌ Request failed:', err);
        setError("Не вдалося з'єднатися з сервером.");
      }
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <AuthShell
      sheet="02"
      heading="Створіть акаунт"
      drawing={<CarTop style={{ width: '100%', height: 140 }} title="Креслення легкового авто, вид зверху, з розмірами" />}
      aside={
        <AuthSteps
          steps={[
            { title: 'Номер і пароль', note: 'Зараз', state: 'current' },
            { title: 'Код із Telegram', note: 'Підтвердження номера', state: 'next' },
          ]}
        />
      }>
      <View style={authFormStyles.form}>
        <AuthFormHead eyebrow="Крок 1 з 2" title="Реєстрація" />

        {!!error && <Alert tone="error">{error}</Alert>}

        <Field label="Номер телефону">
          <Input
            placeholder="+38(0__)-___-__-__"
            value={phone_number}
            onChangeText={(value) => setPhoneNumber(formatPhoneNumber(value))}
            keyboardType="phone-pad"
            textContentType="telephoneNumber"
            autoComplete="tel"
            maxLength={PHONE_MASK_LENGTH}
            autoCapitalize="none"
            returnKeyType="next"
            onSubmitEditing={() => passwordInputRef.current?.focus()}
            submitBehavior="submit"
          />
        </Field>

        <Field label="Пароль">
          <PasswordInput
            ref={passwordInputRef}
            placeholder="Введіть пароль"
            value={password}
            onChangeText={changePassword}
            textContentType="newPassword"
            autoComplete="new-password"
            returnKeyType="next"
            onSubmitEditing={() => rPasswordInputRef.current?.focus()}
            submitBehavior="submit"
          />
        </Field>

        <Field label="Повторіть пароль" error={mismatch ? 'Паролі не збігаються' : undefined}>
          <PasswordInput
            ref={rPasswordInputRef}
            placeholder="Повторне введення пароля"
            value={r_password}
            onChangeText={changeRPassword}
            textContentType="newPassword"
            autoComplete="new-password"
            invalid={mismatch}
            returnKeyType="done"
            onSubmitEditing={handleSubmit}
          />
        </Field>

        <View style={styles.telegramNote}>
          <Ionicons name="paper-plane-outline" size={18} color={colors.bpText} />
          <Text style={styles.telegramText}>
            Ми надішлемо 6-значний код підтвердження в Telegram на цей номер.
          </Text>
        </View>

        <Button
          title={isSubmitting ? 'Надсилаємо код...' : 'Зареєструватися'}
          size="lg"
          block
          loading={isSubmitting}
          onPress={handleSubmit}
        />

        <AuthFooter text="Вже є акаунт?" linkText="Увійти" href="/login" />
      </View>
    </AuthShell>
  );
};

export default SignUpPage;

const styles = StyleSheet.create({
  telegramNote: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: radius.base,
    backgroundColor: colors.bpBg,
  },
  telegramText: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 21,
    color: colors.bpText,
  },
});
