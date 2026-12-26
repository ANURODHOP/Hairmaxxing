import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle } from 'react-native-svg';
import { STUDIO } from '../../theme/tokens';

// ─── Surface Card ────────────────────────────────────────────────────────────
export const Card: React.FC<{
  children: React.ReactNode;
  style?: ViewStyle | ViewStyle[];
  padded?: boolean;
}> = ({ children, style, padded = true }) => (
  <View style={[styles.card, padded && styles.cardPadded, style]}>{children}</View>
);

// ─── Section Eyebrow / Label ─────────────────────────────────────────────────
export const SectionLabel: React.FC<{
  children: React.ReactNode;
  style?: any;
}> = ({ children, style }) => (
  <Text style={[styles.sectionLabel, style]}>{children}</Text>
);

// ─── Status Badge ────────────────────────────────────────────────────────────
export const Badge: React.FC<{
  label: string;
  tone?: 'neutral' | 'brand' | 'positive' | 'warning' | 'danger';
  icon?: keyof typeof Ionicons.glyphMap;
}> = ({ label, tone = 'neutral', icon }) => {
  const palette =
    tone === 'brand'
      ? { bg: STUDIO.brandSoft, border: STUDIO.brandBorder, text: STUDIO.brand }
      : tone === 'positive'
        ? { bg: STUDIO.positiveSoft, border: STUDIO.positiveBorder, text: STUDIO.positive }
        : tone === 'warning'
          ? { bg: STUDIO.warningSoft, border: STUDIO.warningBorder, text: STUDIO.warning }
          : tone === 'danger'
            ? { bg: STUDIO.dangerSoft, border: STUDIO.dangerBorder, text: STUDIO.danger }
            : { bg: STUDIO.surfaceElevated, border: STUDIO.border, text: STUDIO.textSecondary };

  return (
    <View style={[styles.badge, { backgroundColor: palette.bg, borderColor: palette.border }]}>
      {icon ? <Ionicons name={icon} size={11} color={palette.text} /> : null}
      <Text style={[styles.badgeText, { color: palette.text }]}>{label}</Text>
    </View>
  );
};

// ─── Button ──────────────────────────────────────────────────────────────────
export const StudioButton: React.FC<{
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  icon?: keyof typeof Ionicons.glyphMap;
  iconPosition?: 'left' | 'right';
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle | ViewStyle[];
  fullWidth?: boolean;
}> = ({
  label,
  onPress,
  variant = 'primary',
  icon,
  iconPosition = 'right',
  loading = false,
  disabled = false,
  style,
  fullWidth = false,
}) => {
  const isDisabled = disabled || loading;

  const containerStyle =
    variant === 'primary'
      ? styles.btnPrimary
      : variant === 'secondary'
        ? styles.btnSecondary
        : variant === 'danger'
          ? styles.btnDanger
          : styles.btnGhost;

  const textColor =
    variant === 'primary'
      ? STUDIO.textInverse
      : variant === 'danger'
        ? STUDIO.danger
        : variant === 'ghost'
          ? STUDIO.textSecondary
          : STUDIO.text;

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.82}
      style={[
        styles.btnBase,
        containerStyle,
        fullWidth && { width: '100%' },
        isDisabled && styles.btnDisabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={textColor} />
      ) : (
        <>
          {icon && iconPosition === 'left' ? (
            <Ionicons name={icon} size={16} color={textColor} />
          ) : null}
          <Text style={[styles.btnText, { color: textColor }]}>{label}</Text>
          {icon && iconPosition === 'right' ? (
            <Ionicons name={icon} size={16} color={textColor} />
          ) : null}
        </>
      )}
    </TouchableOpacity>
  );
};

// ─── Linear Progress Bar ─────────────────────────────────────────────────────
export const ProgressBar: React.FC<{
  percent: number;
  color?: string;
  height?: number;
  trackColor?: string;
  markerPercent?: number;
}> = ({
  percent,
  color = STUDIO.brand,
  height = 4,
  trackColor = STUDIO.border,
  markerPercent,
}) => {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <View style={[styles.progressTrack, { height, backgroundColor: trackColor }]}>
      <View
        style={[
          styles.progressFill,
          { width: `${clamped}%`, backgroundColor: color, height },
        ]}
      />
      {markerPercent !== undefined ? (
        <View
          style={[
            styles.progressMarker,
            {
              left: `${Math.max(0, Math.min(100, markerPercent))}%`,
              height: height + 6,
              top: -3,
            },
          ]}
        />
      ) : null}
    </View>
  );
};

// ─── Real SVG Circular Progress Ring ─────────────────────────────────────────
export const RingProgress: React.FC<{
  percent: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  trackColor?: string;
  children?: React.ReactNode;
}> = ({
  percent,
  size = 56,
  strokeWidth = 4,
  color = STUDIO.brand,
  trackColor = STUDIO.border,
  children,
}) => {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = (size - strokeWidth) / 2;
  const cx = size / 2;
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle
          cx={cx}
          cy={cx}
          r={r}
          stroke={trackColor}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={cx}
          cy={cx}
          r={r}
          stroke={color}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={`${circumference}`}
          strokeDashoffset={`${dashOffset}`}
          strokeLinecap="round"
          transform={`rotate(-90 ${cx} ${cx})`}
        />
      </Svg>
      {children}
    </View>
  );
};

// ─── Loading / Empty / Error States ──────────────────────────────────────────
export const LoadingState: React.FC<{ label?: string }> = ({ label = 'Loading…' }) => (
  <View style={styles.centerState}>
    <ActivityIndicator size="small" color={STUDIO.brand} />
    <Text style={styles.centerStateSub}>{label}</Text>
  </View>
);

export const FeedbackState: React.FC<{
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  message: string;
  tone?: 'neutral' | 'danger' | 'brand';
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}> = ({
  icon,
  title,
  message,
  tone = 'neutral',
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
}) => {
  const iconColor =
    tone === 'danger'
      ? STUDIO.danger
      : tone === 'brand'
        ? STUDIO.brand
        : STUDIO.textSecondary;

  return (
    <View style={styles.centerState}>
      <View style={styles.feedbackIconWrap}>
        <Ionicons name={icon} size={24} color={iconColor} />
      </View>
      <Text style={styles.feedbackTitle}>{title}</Text>
      <Text style={styles.feedbackMessage}>{message}</Text>
      {actionLabel && onAction ? (
        <StudioButton
          label={actionLabel}
          onPress={onAction}
          variant="primary"
          style={{ marginTop: 20, minWidth: 180 }}
        />
      ) : null}
      {secondaryLabel && onSecondary ? (
        <StudioButton
          label={secondaryLabel}
          onPress={onSecondary}
          variant="ghost"
          style={{ marginTop: 8 }}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: STUDIO.surface,
    borderWidth: 1,
    borderColor: STUDIO.border,
    borderRadius: STUDIO.radius.lg,
  },
  cardPadded: {
    padding: 20,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: STUDIO.textMuted,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: STUDIO.radius.sm,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  btnBase: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: STUDIO.radius.md,
    ...STUDIO.webPointer,
  },
  btnPrimary: {
    backgroundColor: STUDIO.accent,
  },
  btnSecondary: {
    backgroundColor: STUDIO.surfaceElevated,
    borderWidth: 1,
    borderColor: STUDIO.borderStrong,
  },
  btnDanger: {
    backgroundColor: STUDIO.dangerSoft,
    borderWidth: 1,
    borderColor: STUDIO.dangerBorder,
  },
  btnGhost: {
    backgroundColor: 'transparent',
  },
  btnDisabled: {
    opacity: 0.45,
  },
  btnText: {
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 0.1,
  },
  progressTrack: {
    width: '100%',
    borderRadius: 999,
    position: 'relative',
    justifyContent: 'center',
  },
  progressFill: {
    borderRadius: 999,
  },
  progressMarker: {
    position: 'absolute',
    width: 2,
    borderRadius: 1,
    backgroundColor: STUDIO.text,
    marginLeft: -1,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingVertical: 48,
  },
  centerStateSub: {
    color: STUDIO.textSecondary,
    fontSize: 13,
    fontWeight: '500',
    marginTop: 12,
  },
  feedbackIconWrap: {
    width: 48,
    height: 48,
    borderRadius: STUDIO.radius.lg,
    backgroundColor: STUDIO.surfaceElevated,
    borderWidth: 1,
    borderColor: STUDIO.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  feedbackTitle: {
    color: STUDIO.text,
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 6,
  },
  feedbackMessage: {
    color: STUDIO.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 360,
  },
});
