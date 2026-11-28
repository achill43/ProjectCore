import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { colors, fonts, radius, shadows, type } from '@/constants/design';

import { IconButton } from './button';

interface DialogProps {
  visible: boolean;
  title: string;
  // The small accent line above the title: the service it is about.
  eyebrow?: string;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
}

/**
 * The shell every modal window shares, like the web's Dialog: backdrop, a
 * panel with a header and close button, a scrolling body and a footer. A tap
 * on the backdrop or Android's Back closes it.
 */
export function Dialog({ visible, title, eyebrow, onClose, footer, children }: DialogProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={styles.backdrop}>
          {/* Behind the panel, so a tap inside the panel never reaches it. */}
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Закрити"
          />
          <View style={styles.panel} accessibilityViewIsModal>
            <View style={styles.header}>
              <View style={styles.heading}>
                {!!eyebrow && (
                  <Text style={styles.eyebrow} numberOfLines={1}>
                    {eyebrow}
                  </Text>
                )}
                <Text style={styles.title} accessibilityRole="header">
                  {title}
                </Text>
              </View>
              <IconButton icon="close" variant="round" accessibilityLabel="Закрити" onPress={onClose} />
            </View>
            <ScrollView
              style={styles.bodyScroll}
              contentContainerStyle={styles.body}
              keyboardShouldPersistTaps="handled">
              {children}
            </ScrollView>
            {footer && <View style={styles.footer}>{footer}</View>}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 40,
    backgroundColor: colors.backdrop,
  },
  panel: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '100%',
    alignSelf: 'center',
    overflow: 'hidden',
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    ...shadows.pop,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    paddingHorizontal: 18,
    paddingTop: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.lineSoft,
  },
  heading: {
    flex: 1,
    gap: 2,
  },
  eyebrow: {
    ...type.eyebrow,
    fontSize: 11,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 28,
    lineHeight: 31,
    color: colors.ink,
  },
  // Its content's height, but it shrinks and scrolls once the panel would
  // outgrow the screen.
  bodyScroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  body: {
    gap: 18,
    paddingHorizontal: 18,
    paddingVertical: 20,
  },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: colors.lineSoft,
  },
});
