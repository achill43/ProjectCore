import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { colors, fonts, radius } from '@/constants/design';

export type IconName = ComponentProps<typeof Ionicons>['name'];

// The button variants of components/ui/ui.module.scss on the web. `soft` is
// the web's btnPeach.
export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'dark'
  | 'soft'
  | 'success'
  | 'danger'
  | 'ghost';

interface Look {
  background: string;
  border: string;
  text: string;
}

// The resting look and, for a touch, the pressed one (the web's :hover).
const LOOKS: Record<ButtonVariant, { rest: Look; pressed: Look }> = {
  primary: {
    rest: { background: colors.accent, border: colors.accent, text: colors.ink },
    pressed: { background: colors.accentDarker, border: colors.accentDarker, text: '#ffffff' },
  },
  secondary: {
    rest: { background: colors.surface, border: colors.lineChip, text: colors.ink },
    pressed: { background: colors.sand, border: colors.lineInput, text: colors.ink },
  },
  dark: {
    rest: { background: colors.ink, border: colors.ink, text: '#ffffff' },
    pressed: { background: '#33332f', border: '#33332f', text: '#ffffff' },
  },
  soft: {
    rest: { background: colors.accentSoft, border: colors.accentSoft, text: colors.accentDarker },
    pressed: { background: colors.accentSoftPressed, border: colors.accentSoftPressed, text: colors.accentDarker },
  },
  success: {
    rest: { background: colors.green, border: colors.green, text: '#ffffff' },
    pressed: { background: colors.greenPressed, border: colors.greenPressed, text: '#ffffff' },
  },
  danger: {
    rest: { background: colors.surface, border: colors.dangerBorder, text: colors.danger },
    pressed: { background: colors.dangerBg, border: colors.dangerBorder, text: colors.danger },
  },
  ghost: {
    rest: { background: 'transparent', border: 'transparent', text: colors.accentDeep },
    pressed: { background: 'transparent', border: 'transparent', text: colors.accentDarker },
  },
};

interface ButtonProps {
  title: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  icon?: IconName;
  iconRight?: IconName;
  // Shows a spinner in place of the icon and blocks presses.
  loading?: boolean;
  disabled?: boolean;
  // Stretches to the width of its container.
  block?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  loading = false,
  disabled = false,
  block = false,
  style,
  accessibilityLabel,
}: ButtonProps) {
  const isDisabled = disabled || loading;
  const iconSize = size === 'sm' ? 16 : 18;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => {
        const look = LOOKS[variant][pressed ? 'pressed' : 'rest'];
        return [
          styles.base,
          styles[size],
          { backgroundColor: look.background, borderColor: look.border },
          block && styles.block,
          isDisabled && styles.disabled,
          style,
        ];
      }}>
      {({ pressed }) => {
        const color = LOOKS[variant][pressed ? 'pressed' : 'rest'].text;
        return (
          <>
            {loading ? (
              <ActivityIndicator size="small" color={color} />
            ) : (
              icon && <Ionicons name={icon} size={iconSize} color={color} />
            )}
            <Text style={[styles.text, size === 'sm' && styles.textSm, { color }]} numberOfLines={1}>
              {title}
            </Text>
            {iconRight && <Ionicons name={iconRight} size={iconSize} color={color} />}
          </>
        );
      }}
    </Pressable>
  );
}

interface IconButtonProps {
  icon: IconName;
  onPress?: () => void;
  // Required: an icon alone says nothing to a screen reader.
  accessibilityLabel: string;
  variant?: 'outline' | 'round' | 'accent';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** A 44 pt square icon button: outlined, a sand circle (a dialog's close) or accent. */
export function IconButton({
  icon,
  onPress,
  accessibilityLabel,
  variant = 'outline',
  disabled = false,
  style,
}: IconButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.icon,
        variant === 'outline' && [styles.iconOutline, pressed && styles.iconOutlinePressed],
        variant === 'round' && [styles.iconRound, pressed && styles.iconRoundPressed],
        variant === 'accent' && [styles.iconAccent, pressed && styles.iconAccentPressed],
        disabled && styles.disabled,
        style,
      ]}>
      <Ionicons name={icon} size={variant === 'round' ? 20 : 18} color={colors.ink} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    borderWidth: 1,
  },
  sm: {
    height: 40,
    paddingHorizontal: 14,
    borderRadius: radius.sm,
  },
  md: {
    height: 48,
    paddingHorizontal: 22,
    borderRadius: radius.base,
  },
  lg: {
    height: 52,
    paddingHorizontal: 22,
    borderRadius: radius.base,
  },
  block: {
    alignSelf: 'stretch',
  },
  disabled: {
    opacity: 0.55,
  },
  text: {
    flexShrink: 1,
    fontFamily: fonts.bodySemi,
    fontSize: 15,
  },
  textSm: {
    fontSize: 14,
  },
  icon: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconOutline: {
    borderWidth: 1,
    borderColor: colors.lineChip,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
  },
  iconOutlinePressed: {
    borderColor: colors.lineInput,
    backgroundColor: colors.sand,
  },
  iconRound: {
    borderRadius: radius.pill,
    backgroundColor: colors.sand,
  },
  iconRoundPressed: {
    backgroundColor: '#e8e4da',
  },
  iconAccent: {
    borderRadius: radius.base,
    backgroundColor: colors.accent,
  },
  iconAccentPressed: {
    backgroundColor: colors.accentDeep,
  },
});
