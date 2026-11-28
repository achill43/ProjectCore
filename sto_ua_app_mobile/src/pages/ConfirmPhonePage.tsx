import { isAxiosError } from 'axios';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Keyboard, View } from 'react-native';
import type { TextInputInstance } from 'react-native';

import { AuthFormHead, authFormStyles, AuthShell, AuthSteps } from '../components/auth-shell';
import { Wheel } from '../components/blueprints';
import { Button } from '../components/ui/button';
import { Alert } from '../components/ui/elements';
import { CodeInput, Field, Input, PasswordInput } from '../components/ui/input';
import { useAuth } from '../hooks/use-auth';
import api from '../services/api_service';
import { formatPhoneNumber, PHONE_MASK_LENGTH, stripPhoneNumberMask } from '../utils/phone';

// The backend sends a 6-digit code (CODE_LENGTH in the web's ConfirmPhoneNumber).
const CODE_LENGTH = 6;

// Mirrors frontend_ssr/src/views/ConfirmPhoneNumber.tsx.
const ConfirmPhonePage = () => {
  // Passed by the sign-up screen. Empty when the screen is opened directly, in
  // which case the number is typed by hand.
  const params = useLocalSearchParams<{ phone_number?: string }>();
  // Reformatted rather than trusted as-is, so the field matches the mask
  // whichever form the number arrives in.
  const [phone_number, setPhoneNumber] = useState(
    formatPhoneNumber(params.phone_number ?? '')
  );
  const [one_time_code, setOneTimeCode] = useState('');
  // The password from sign-up. The server checks it with the code, so a code
  // that arrives after someone else signed the number up again does not
  // activate the account under their password.
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const router = useRouter();
  const { signIn } = useAuth();
  const codeInputRef = useRef<TextInputInstance>(null);
  const passwordInputRef = useRef<TextInputInstance>(null);

  const handleSubmit = async () => {
    Keyboard.dismiss();
    if (isSubmitting) {
      return;
    }
    setError('');
    setIsSubmitting(true);
    try {
      const response = await api.post('/users/confirm_phone_number/', {
        phone_number: stripPhoneNumberMask(phone_number),
        one_time_code,
        password,
      });
      const { user, session } = response.data;
      // Зберігаємо у сховищі (для getStoredAuth та інтерцептора axios) і в
      // контексті, щоб навігація одразу показала вкладки користувача.
      await signIn({ user, session });
      // replace: the sign-up flow is finished, so Back should not return to it.
      router.replace('/profile');
    } catch (err) {
      if (isAxiosError(err) && err.response) {
        console.error('❌ Server error:', err.response.data);
        setError(err.response.data?.error_message ?? 'Не вдалося підтвердити номер.');
      } else {
        console.error('❌ Request failed:', err);
        setError("Не вдалося з'єднатися з сервером.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // A full code moves on to the password, as Next on the keyboard would.
  const changeCode = (code: string) => {
    setOneTimeCode(code);
    if (code.length === CODE_LENGTH && one_time_code.length < CODE_LENGTH) {
      passwordInputRef.current?.focus();
    }
  };

  return (
    <AuthShell
      sheet="03"
      heading="Перевірте Telegram"
      drawing={<Wheel style={{ width: '100%', height: 150 }} title="Креслення колеса з диском, з розмірами" />}
      aside={
        <AuthSteps
          steps={[
            { title: 'Номер і пароль', note: 'Готово', state: 'done' },
            { title: 'Код із Telegram', note: 'Зараз', state: 'current' },
          ]}
        />
      }>
      <View style={authFormStyles.form}>
        <AuthFormHead
          eyebrow="Крок 2 з 2"
          title="Підтвердження номера"
          subtitle="Введіть код, який ми надіслали в Telegram."
        />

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
            onSubmitEditing={() => codeInputRef.current?.focus()}
            submitBehavior="submit"
          />
        </Field>

        <Field label="Код із Telegram" help="Код дійсний 10 хвилин, на введення є 5 спроб.">
          <CodeInput
            ref={codeInputRef}
            value={one_time_code}
            onChange={changeCode}
            length={CODE_LENGTH}
            onSubmitEditing={() => passwordInputRef.current?.focus()}
          />
        </Field>

        <Field label="Пароль">
          <PasswordInput
            ref={passwordInputRef}
            placeholder="Пароль, вказаний під час реєстрації"
            value={password}
            onChangeText={setPassword}
            textContentType="password"
            autoComplete="current-password"
            returnKeyType="done"
            onSubmitEditing={handleSubmit}
          />
        </Field>

        <Button
          title={isSubmitting ? 'Перевіряємо...' : 'Підтвердити'}
          size="lg"
          block
          loading={isSubmitting}
          onPress={handleSubmit}
        />
      </View>
    </AuthShell>
  );
};

export default ConfirmPhonePage;
