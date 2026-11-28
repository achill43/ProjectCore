import { isAxiosError } from 'axios';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Keyboard, View } from 'react-native';
import type { TextInputInstance } from 'react-native';

import { AuthFooter, AuthFormHead, authFormStyles, AuthShell } from '../components/auth-shell';
import { CarFront } from '../components/blueprints';
import { Button } from '../components/ui/button';
import { Alert } from '../components/ui/elements';
import { Field, Input, PasswordInput } from '../components/ui/input';
import { useAuth } from '../hooks/use-auth';
import api from '../services/api_service';
import { formatPhoneNumber, PHONE_MASK_LENGTH, stripPhoneNumberMask } from '../utils/phone';

// Mirrors frontend_ssr/src/views/SignIn.tsx.
const LoginPage = () => {
  const [phone_number, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const router = useRouter();
  const { signIn } = useAuth();

  // Посилання на друге поле для переходу по кнопці "Next"
  const passwordInputRef = useRef<TextInputInstance>(null);

  const handleSubmit = async () => {
    Keyboard.dismiss();
    if (isSubmitting) {
      return;
    }
    setError('');
    setIsSubmitting(true);
    try {
      const response = await api.post('/users/sign_in/', {
        phone_number: stripPhoneNumberMask(phone_number),
        password,
      });
      const { user, session } = response.data;
      // Зберігаємо у сховищі (для getStoredAuth та інтерцептора axios) і в
      // контексті, щоб навігація одразу показала вкладки користувача.
      await signIn({ user, session });
      router.replace('/profile');
    } catch (err) {
      if (isAxiosError(err) && err.response) {
        console.error('❌ Server error:', err.response.data);
        setError(err.response.data?.error_message || 'Не вдалося увійти. Перевірте номер і пароль.');
      } else {
        console.error('❌ Request failed:', err);
        setError("Не вдалося з'єднатися з сервером.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthShell
      sheet="01"
      heading="З поверненням"
      drawing={<CarFront style={{ width: '100%', height: 150 }} title="Креслення легкового авто, вид спереду, з розмірами" />}>
      <View style={authFormStyles.form}>
        <AuthFormHead
          eyebrow="Ваш акаунт"
          title="Вхід"
          subtitle="Увійдіть за номером телефону та паролем."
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
            onSubmitEditing={() => passwordInputRef.current?.focus()}
            submitBehavior="submit"
          />
        </Field>

        <Field label="Пароль">
          <PasswordInput
            ref={passwordInputRef}
            placeholder="Введіть ваш пароль"
            value={password}
            onChangeText={setPassword}
            textContentType="password"
            autoComplete="current-password"
            returnKeyType="done"
            onSubmitEditing={handleSubmit}
          />
        </Field>

        <Button
          title={isSubmitting ? 'Входимо...' : 'Увійти'}
          size="lg"
          block
          loading={isSubmitting}
          onPress={handleSubmit}
        />

        <AuthFooter text="Ще немає акаунта?" linkText="Зареєструватися" href="/sign_up" />
      </View>
    </AuthShell>
  );
};

export default LoginPage;
