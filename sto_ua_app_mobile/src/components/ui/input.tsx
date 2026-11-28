import { Ionicons } from '@expo/vector-icons';
import { useRef, useState, type ReactNode, type Ref } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputInstance,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { colors, fonts, radius, type } from '@/constants/design';

import type { IconName } from './button';

interface FieldProps {
  label?: string;
  // The web's mono label (filters) instead of the bold one (forms).
  mono?: boolean;
  // Grey text after the label: "· необов’язково".
  labelNote?: string;
  help?: string;
  error?: string;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/** A label, a control, and the help or error line under it. */
export function Field({ label, mono = false, labelNote, help, error, children, style }: FieldProps) {
  return (
    <View style={[styles.field, style]}>
      {!!label && (
        <Text style={mono ? type.monoLabel : type.label}>
          {label}
          {!!labelNote && <Text style={styles.labelNote}> · {labelNote}</Text>}
        </Text>
      )}
      {children}
      {!!error && (
        <View style={styles.errorRow} accessibilityLiveRegion="polite">
          <Ionicons name="alert-circle-outline" size={15} color={colors.danger} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}
      {!!help && !error && <Text style={type.help}>{help}</Text>}
    </View>
  );
}

export interface InputProps extends Omit<TextInputProps, 'style'> {
  ref?: Ref<TextInputInstance>;
  icon?: IconName;
  // Rendered inside the box on the right: a clear or show-password button.
  right?: ReactNode;
  invalid?: boolean;
  size?: 'sm' | 'md';
  // A taller multi-line box, the web's textarea.
  textarea?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** The web's `.input`: white, a 1 pt border, and an accent ring while focused. */
export function Input({
  ref,
  icon,
  right,
  invalid = false,
  size = 'md',
  textarea = false,
  disabled = false,
  style,
  onFocus,
  onBlur,
  ...rest
}: InputProps) {
  const [isFocused, setIsFocused] = useState(false);

  return (
    <View
      style={[
        styles.box,
        size === 'sm' && styles.boxSm,
        textarea && styles.boxTextarea,
        isFocused && styles.boxFocused,
        invalid && styles.boxInvalid,
        disabled && styles.boxDisabled,
        style,
      ]}>
      {icon && (
        <Ionicons
          name={icon}
          size={18}
          color={colors.textSubtle}
          style={textarea ? styles.iconTop : undefined}
        />
      )}
      <TextInput
        ref={ref}
        style={[styles.input, size === 'sm' && styles.inputSm, textarea && styles.textarea, disabled && styles.inputDisabled]}
        placeholderTextColor={colors.placeholder}
        selectionColor={colors.accent}
        editable={!disabled}
        multiline={textarea}
        textAlignVertical={textarea ? 'top' : 'center'}
        onFocus={(event) => {
          setIsFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setIsFocused(false);
          onBlur?.(event);
        }}
        {...rest}
      />
      {right}
    </View>
  );
}

/** A small round button inside an input that empties it. */
export function ClearButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={10} accessibilityRole="button" accessibilityLabel="Очистити">
      <Ionicons name="close-circle" size={18} color={colors.placeholder} />
    </Pressable>
  );
}

/** A password field with a button that shows what was typed. */
export function PasswordInput(props: Omit<InputProps, 'secureTextEntry' | 'right'>) {
  const [isVisible, setIsVisible] = useState(false);
  return (
    <Input
      autoCapitalize="none"
      autoCorrect={false}
      {...props}
      secureTextEntry={!isVisible}
      right={
        <Pressable
          onPress={() => setIsVisible((visible) => !visible)}
          hitSlop={8}
          style={({ pressed }) => [styles.toggle, pressed && styles.togglePressed]}
          accessibilityRole="button"
          accessibilityLabel={isVisible ? 'Сховати пароль' : 'Показати пароль'}
          accessibilityState={{ selected: isVisible }}>
          <Ionicons name={isVisible ? 'eye-off-outline' : 'eye-outline'} size={19} color={colors.textSubtle} />
        </Pressable>
      }
    />
  );
}

interface CodeInputProps {
  // The digits typed so far, at most `length` of them.
  value: string;
  onChange: (value: string) => void;
  length?: number;
  invalid?: boolean;
  onSubmitEditing?: () => void;
  ref?: Ref<TextInputInstance>;
}

/**
 * A one-time code shown as separate boxes, one digit each, like the web's
 * CodeInput. One hidden field takes the typing underneath, so paste, the
 * keyboard's suggestion of a code from a message and backspace all work as in
 * any text field.
 */
export function CodeInput({ value, onChange, length = 6, invalid = false, onSubmitEditing, ref }: CodeInputProps) {
  const inputRef = useRef<TextInputInstance>(null);
  const [isFocused, setIsFocused] = useState(false);
  const digits = Array.from({ length }, (_, index) => value[index] ?? '');
  // The box the next digit goes into; the last one once the code is full.
  const activeIndex = Math.min(value.length, length - 1);

  return (
    <Pressable
      style={styles.codeRow}
      onPress={() => inputRef.current?.focus()}
      accessible={false}>
      {digits.map((digit, index) => (
        <View
          key={index}
          style={[
            styles.codeBox,
            isFocused && index === activeIndex && styles.boxFocused,
            invalid && styles.boxInvalid,
          ]}>
          <Text style={styles.codeDigit}>{digit}</Text>
        </View>
      ))}
      <TextInput
        ref={(element) => {
          inputRef.current = element;
          if (typeof ref === 'function') {
            ref(element);
          } else if (ref) {
            ref.current = element;
          }
        }}
        value={value}
        onChangeText={(text) => onChange(text.replace(/\D/g, '').slice(0, length))}
        maxLength={length}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        onSubmitEditing={onSubmitEditing}
        caretHidden
        style={styles.codeHidden}
        accessibilityLabel={`Код із ${length} цифр`}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: 6,
  },
  labelNote: {
    fontFamily: fonts.body,
    color: colors.textSubtle,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  errorText: {
    flexShrink: 1,
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: colors.danger,
  },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 48,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.lineInput,
    borderRadius: radius.base,
    backgroundColor: colors.surface,
  },
  boxSm: {
    height: 44,
  },
  boxTextarea: {
    height: undefined,
    minHeight: 132,
    alignItems: 'flex-start',
    paddingVertical: 12,
  },
  boxFocused: {
    borderColor: colors.accent,
    boxShadow: `0 0 0 4px ${colors.accentRing}`,
  },
  boxInvalid: {
    borderColor: colors.dangerStrong,
    boxShadow: '0 0 0 3px rgba(192, 57, 43, 0.12)',
  },
  boxDisabled: {
    borderColor: colors.lineDisabled,
    backgroundColor: colors.sand,
  },
  iconTop: {
    marginTop: 2,
  },
  input: {
    flex: 1,
    alignSelf: 'stretch',
    // Android pads a TextInput vertically by default, which pushes the text
    // off centre in a fixed-height box.
    paddingVertical: 0,
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.ink,
  },
  inputSm: {
    fontSize: 14,
  },
  inputDisabled: {
    color: colors.textDisabled,
  },
  textarea: {
    minHeight: 106,
    lineHeight: 22,
  },
  toggle: {
    width: 36,
    height: 36,
    marginRight: -8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
  },
  togglePressed: {
    backgroundColor: colors.sand,
  },
  codeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  codeBox: {
    flex: 1,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.lineInput,
    borderRadius: radius.base,
    backgroundColor: colors.surface,
  },
  codeDigit: {
    fontFamily: fonts.monoSemi,
    fontSize: 24,
    color: colors.ink,
  },
  // Kept on screen (an off-screen field may not get focus on Android), but
  // invisible and under the boxes.
  codeHidden: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
  },
});
