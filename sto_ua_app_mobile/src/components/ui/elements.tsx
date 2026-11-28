import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { colors, fonts, radius, shadows, type } from '@/constants/design';

import type { IconName } from './button';

// The surfaces, chips, badges and alerts of components/ui/ui.module.scss.

interface CardProps {
  children: ReactNode;
  // `raised`: the larger radius and deeper shadow of the web's cardRaised.
  raised?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Card({ children, raised = false, style }: CardProps) {
  return <View style={[styles.card, raised && styles.cardRaised, style]}>{children}</View>;
}

interface ChipProps {
  label: string;
  active?: boolean;
  onPress: () => void;
  size?: 'sm' | 'md';
}

/** One option of a chip group; the group is a radio group, so a chip is a radio. */
export function Chip({ label, active = false, onPress, size = 'md' }: ChipProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: active }}
      style={({ pressed }) => [
        styles.chip,
        size === 'sm' && styles.chipSm,
        pressed && !active && styles.chipPressed,
        active && styles.chipActive,
      ]}>
      <Text
        style={[
          styles.chipText,
          size === 'sm' && styles.chipTextSm,
          active && styles.chipTextActive,
        ]}
        numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

type AlertTone = 'error' | 'success' | 'info' | 'warn';

const ALERTS: Record<AlertTone, { icon: IconName; background: string; border: string; text: string; iconColor: string }> = {
  error: {
    icon: 'alert-circle-outline',
    background: colors.dangerBg,
    border: colors.dangerBorder,
    text: colors.danger,
    iconColor: colors.danger,
  },
  success: {
    icon: 'checkmark-circle-outline',
    background: colors.greenBg,
    border: colors.greenBorder,
    text: colors.green,
    iconColor: colors.green,
  },
  info: {
    icon: 'information-circle-outline',
    background: colors.bpBg,
    border: colors.bpBg,
    text: colors.bpText,
    iconColor: colors.bpText,
  },
  warn: {
    icon: 'information-circle-outline',
    background: colors.warnBg,
    border: colors.warnBorder,
    text: colors.warnText,
    iconColor: colors.warnIcon,
  },
};

interface AlertProps {
  tone: AlertTone;
  children: ReactNode;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
}

/** A tinted box with an icon: an error, a success, a note or a warning. */
export function Alert({ tone, children, icon, style }: AlertProps) {
  const look = ALERTS[tone];
  return (
    <View
      style={[styles.alert, { backgroundColor: look.background, borderColor: look.border }, style]}
      accessibilityRole={tone === 'error' ? 'alert' : undefined}
      accessibilityLiveRegion={tone === 'error' || tone === 'success' ? 'polite' : undefined}>
      <Ionicons name={icon ?? look.icon} size={19} color={look.iconColor} style={styles.alertIcon} />
      {typeof children === 'string' ? (
        <Text style={[styles.alertText, { color: look.text }]}>{children}</Text>
      ) : (
        <View style={styles.alertBody}>{children}</View>
      )}
    </View>
  );
}

/** The text style an Alert's body uses, for alerts with links or several lines. */
export const alertTextStyle = (tone: AlertTone) => [styles.alertText, { color: ALERTS[tone].text }];

/** The centred message of an empty or loading list. */
export function StateView({ text, loading = false, style }: { text?: string; loading?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.state, style]}>
      {loading && <ActivityIndicator size="large" color={colors.accent} />}
      {!!text && <Text style={styles.stateText}>{text}</Text>}
    </View>
  );
}

/** The heading block of a screen: eyebrow, title and an optional lead. */
export function PageHead({
  eyebrow,
  title,
  lead,
  aside,
}: {
  eyebrow?: string;
  title: string;
  lead?: string;
  // Beside the title.
  aside?: ReactNode;
}) {
  return (
    <View style={styles.pageHead}>
      {!!eyebrow && <Text style={type.eyebrow}>{eyebrow}</Text>}
      <Text style={type.pageTitle} accessibilityRole="header">
        {title}
      </Text>
      {aside}
      {!!lead && <Text style={type.lead}>{lead}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  cardRaised: {
    borderRadius: radius.xl,
    ...shadows.raised,
  },
  chip: {
    height: 40,
    paddingHorizontal: 18,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.lineChip,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  chipSm: {
    height: 36,
    paddingHorizontal: 14,
  },
  chipPressed: {
    borderColor: colors.lineInput,
  },
  chipActive: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  chipText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    color: colors.ink,
  },
  chipTextSm: {
    fontSize: 13,
  },
  chipTextActive: {
    fontFamily: fonts.bodySemi,
    color: colors.accentDarker,
  },
  alert: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderRadius: 14,
  },
  alertIcon: {
    marginTop: 2,
  },
  alertBody: {
    flex: 1,
    gap: 6,
  },
  alertText: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 22,
  },
  state: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingVertical: 48,
    paddingHorizontal: 20,
  },
  stateText: {
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 22,
    color: colors.textMuted,
    textAlign: 'center',
  },
  pageHead: {
    gap: 8,
  },
});
