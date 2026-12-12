import Feather from '@expo/vector-icons/Feather';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme, fontSize, radius, spacing, touchTarget, type ThemeColors } from '../theme';

type IconName = React.ComponentProps<typeof Feather>['name'];

export function TouchlineMark({ size = 34 }: { size?: number }) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  return (
    <View accessible={false} style={[styles.touchlineMark, { width: size, height: size }]}>
      <View style={[styles.pitchOutline, { width: size * 0.58, height: size * 0.68 }]}>
        <View style={styles.pitchHalfLine} />
        <View style={[styles.pitchCircle, { width: size * 0.21, height: size * 0.21 }]} />
      </View>
    </View>
  );
}

export function ScreenHeader({ title, subtitle, eyebrow, accessory }: {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  accessory?: ReactNode;
}) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  return (
    <View style={styles.screenHeader}>
      <View style={styles.headingCopy}>
        {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
        <Text accessibilityRole="header" style={styles.heading}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {accessory}
    </View>
  );
}

export function Notice({ message, tone = 'info', actionLabel, onAction, onDismiss }: {
  message: string;
  tone?: 'info' | 'error';
  actionLabel?: string;
  onAction?: () => void;
  onDismiss?: () => void;
}) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const error = tone === 'error';
  return (
    <View style={[styles.notice, error && styles.errorNotice, onDismiss && styles.dismissibleNotice]}>
      <Feather name={error ? 'alert-circle' : 'wifi-off'} size={16} color={error ? colors.error : colors.accent} />
      <Text accessibilityRole={error ? 'alert' : undefined} style={[styles.noticeText, error && styles.errorText]}>
        {message}
      </Text>
      {actionLabel && onAction ? (
        <Pressable accessibilityRole="button" onPress={onAction} style={styles.noticeAction}>
          <Text style={styles.noticeActionText}>{actionLabel}</Text>
        </Pressable>
      ) : null}
      {onDismiss ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Dismiss notification"
          onPress={onDismiss} style={styles.noticeDismiss}>
          <Feather name="x" size={16} color={error ? colors.error : colors.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function EmptyState({ icon, title, description, actionLabel, onAction }: {
  icon: IconName;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  return (
    <View style={styles.emptyState}>
      <View style={styles.emptyIcon}>
        <Feather name={icon} size={22} color={colors.accent} />
      </View>
      <Text accessibilityRole="header" style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyDescription}>{description}</Text>
      {actionLabel && onAction ? (
        <Pressable accessibilityRole="button" onPress={onAction} style={styles.emptyAction}>
          <Text style={styles.emptyActionText}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    touchlineMark: {
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.sm,
      backgroundColor: colors.accent,
    },
    pitchOutline: {
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: colors.onAccent,
      borderRadius: 2,
    },
    pitchHalfLine: {
      position: 'absolute',
      left: 0,
      right: 0,
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.onAccent,
    },
    pitchCircle: {
      borderWidth: 1,
      borderColor: colors.onAccent,
      borderRadius: radius.round,
    },
    screenHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.md,
      paddingTop: spacing.xs,
      paddingBottom: spacing.sm,
    },
    headingCopy: { flex: 1, gap: spacing.xxs },
    eyebrow: { color: colors.accent, fontSize: fontSize.caption, fontWeight: '700' },
    heading: { color: colors.text, fontSize: fontSize.heading, fontWeight: '700', letterSpacing: -0.5 },
    subtitle: { color: colors.muted, fontSize: fontSize.small, lineHeight: 19 },
    notice: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      backgroundColor: colors.tint,
      borderRadius: radius.md,
    },
    dismissibleNotice: { paddingVertical: spacing.xxs },
    errorNotice: { backgroundColor: colors.errorSurface },
    noticeText: { flex: 1, color: colors.text, fontSize: fontSize.small, lineHeight: 18 },
    errorText: { color: colors.error },
    noticeAction: { minHeight: touchTarget, justifyContent: 'center', paddingHorizontal: spacing.xs },
    noticeActionText: { color: colors.accent, fontSize: fontSize.small, fontWeight: '700' },
    noticeDismiss: { minWidth: touchTarget, minHeight: touchTarget, alignItems: 'center', justifyContent: 'center' },
    emptyState: { alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.sm },
    emptyIcon: {
      width: 52,
      height: 52,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.round,
      backgroundColor: colors.tint,
      marginBottom: spacing.xs,
    },
    emptyTitle: { color: colors.text, fontSize: fontSize.title, fontWeight: '700', textAlign: 'center' },
    emptyDescription: { color: colors.muted, fontSize: fontSize.body, lineHeight: 22, textAlign: 'center', maxWidth: 340 },
    emptyAction: {
      minHeight: touchTarget,
      justifyContent: 'center',
      paddingHorizontal: spacing.lg,
      marginTop: spacing.xs,
      borderRadius: radius.md,
      backgroundColor: colors.accent,
    },
    emptyActionText: { color: colors.onAccent, fontSize: fontSize.small, fontWeight: '700' },
  });
}
