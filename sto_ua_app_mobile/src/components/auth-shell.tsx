import { Ionicons } from '@expo/vector-icons';
import { Link, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BlueprintCaption, BlueprintGrid } from '@/components/blueprints';
import { colors, fonts, GUTTER, radius, shadows, type } from '@/constants/design';

interface AuthShellProps {
  // The drawing sheet's number in the corner: "01", "02"…
  sheet: string;
  heading: string;
  drawing: ReactNode;
  // Under the drawing, such as the sign-up steps.
  aside?: ReactNode;
  children: ReactNode;
}

/**
 * The sign-in, sign-up and confirmation screens, as the web's AuthShell: a
 * blueprint panel and the form. On a phone the panel sits above the form.
 */
export function AuthShell({ sheet, heading, drawing, aside, children }: AuthShellProps) {
  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag">
          <View style={styles.shell}>
            <View style={styles.panel}>
              <BlueprintGrid />
              <BlueprintCaption left="STO.UA / Акаунт" right={`Аркуш ${sheet}`} />
              <Text style={styles.heading}>{heading}</Text>
              <View style={styles.drawing}>{drawing}</View>
              {aside}
            </View>
            <View style={styles.formSide}>{children}</View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** The form's heading: eyebrow, title and an optional line under it. */
export function AuthFormHead({ eyebrow, title, subtitle }: { eyebrow: string; title: string; subtitle?: string }) {
  return (
    <View style={styles.formHead}>
      <Text style={type.eyebrow}>{eyebrow}</Text>
      <Text style={styles.formTitle} accessibilityRole="header">
        {title}
      </Text>
      {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
    </View>
  );
}

/** The line under the form: "Ще немає акаунта? Зареєструватися". */
export function AuthFooter({ text, linkText, href }: { text: string; linkText: string; href: Href }) {
  return (
    <View style={styles.footer}>
      <Text style={styles.footerText}>
        {text}{' '}
        <Link href={href} style={styles.footerLink}>
          {linkText}
        </Link>
      </Text>
    </View>
  );
}

/** The gap between the form's rows. */
export const authFormStyles = StyleSheet.create({
  form: {
    gap: 18,
  },
});

interface Step {
  title: string;
  note: string;
  state: 'done' | 'current' | 'next';
}

/** The two sign-up steps: number and password, then the Telegram code. */
export function AuthSteps({ steps }: { steps: Step[] }) {
  return (
    <View style={styles.list}>
      {steps.map((step, index) => (
        <View
          key={step.title}
          style={styles.listRow}
          accessible
          accessibilityLabel={`Крок ${index + 1}: ${step.title}, ${step.note}`}>
          <View style={[styles.stepMark, styles[step.state]]}>
            {step.state === 'done' ? (
              <Ionicons name="checkmark" size={16} color={colors.bpLine} />
            ) : (
              <Text style={[styles.stepNumber, step.state === 'next' && styles.stepNumberNext]}>
                {String(index + 1).padStart(2, '0')}
              </Text>
            )}
          </View>
          <View style={styles.stepText}>
            <Text style={styles.stepTitle}>{step.title}</Text>
            <Text style={styles.stepNote}>{step.note}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  flex: {
    flex: 1,
  },
  content: {
    padding: GUTTER,
    paddingBottom: 32,
  },
  shell: {
    gap: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 28,
    backgroundColor: colors.surface,
    ...shadows.raised,
  },
  panel: {
    overflow: 'hidden',
    gap: 14,
    paddingHorizontal: 18,
    paddingVertical: 18,
    borderRadius: radius.lg,
    backgroundColor: colors.bpBg,
  },
  heading: {
    fontFamily: fonts.display,
    fontSize: 40,
    lineHeight: 42,
    color: colors.ink,
  },
  drawing: {
    alignItems: 'center',
  },
  formSide: {
    paddingHorizontal: 12,
    paddingTop: 14,
    paddingBottom: 18,
  },
  formHead: {
    gap: 8,
  },
  formTitle: {
    fontFamily: fonts.display,
    fontSize: 40,
    lineHeight: 43,
    color: colors.ink,
  },
  subtitle: {
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 22,
    color: colors.textMuted,
  },
  footer: {
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: colors.lineSoft,
  },
  footerText: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.textMuted,
    textAlign: 'center',
  },
  footerLink: {
    fontFamily: fonts.bodySemi,
    color: colors.accentDeep,
  },
  list: {
    gap: 10,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepMark: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 17,
  },
  done: {
    backgroundColor: colors.surface,
  },
  current: {
    backgroundColor: colors.accent,
  },
  next: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.bpLine,
  },
  stepNumber: {
    fontFamily: fonts.monoSemi,
    fontSize: 13,
    color: colors.ink,
  },
  stepNumberNext: {
    color: colors.bpDim,
  },
  stepText: {
    flex: 1,
  },
  stepTitle: {
    fontFamily: fonts.bodySemi,
    fontSize: 15,
    color: colors.ink,
  },
  stepNote: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.textMuted,
  },
});
