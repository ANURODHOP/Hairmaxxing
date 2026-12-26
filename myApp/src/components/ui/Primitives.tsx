import React from 'react';
import {
  ActivityIndicator,
  Image,
  ImageSourcePropType,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, G, Line, Polygon, Text as SvgText } from 'react-native-svg';
import { FONTS, STUDIO } from '../../theme/tokens';

// Web data-attribute helper for crisp CSS hover micro-interactions
const webAttr = (attrs: Record<string, string>) =>
  Platform.OS === 'web' ? ({ dataSet: attrs } as any) : {};

// ─── Surface Card ─────────────────────────────────────────────────────────────
export const Card: React.FC<{
  children: React.ReactNode;
  style?: ViewStyle | ViewStyle[] | any;
  padded?: boolean;
  variant?: 'default' | 'elevated' | 'inset' | 'cream' | 'copper';
  interactive?: boolean;
}> = ({ children, style, padded = true, variant = 'default', interactive = false }) => {
  const variantStyle =
    variant === 'cream'
      ? styles.cardCream
      : variant === 'elevated'
        ? styles.cardElevated
        : variant === 'inset'
          ? styles.cardInset
          : variant === 'copper'
            ? styles.cardCopper
            : styles.cardDefault;

  return (
    <View
      {...(interactive ? webAttr({ hmInteractive: 'true' }) : {})}
      style={[
        styles.cardBase,
        variantStyle,
        padded && styles.cardPadded,
        variant !== 'inset' && STUDIO.shadowSoft,
        style,
      ]}
    >
      {children}
    </View>
  );
};

// ─── Editorial Photo Banner ───────────────────────────────────────────────────
export const EditorialBanner: React.FC<{
  source: ImageSourcePropType;
  eyebrow: string;
  title: string;
  subtitle: string;
  rightSlot?: React.ReactNode;
  minHeight?: number;
  compact?: boolean;
  children?: React.ReactNode;
}> = ({ source, eyebrow, title, subtitle, rightSlot, minHeight = 196, compact = false, children }) => (
  <View style={[styles.bannerOuter, { minHeight: compact ? 168 : minHeight }, STUDIO.shadowLift]}>
    <Image source={source} style={styles.bannerImage} resizeMode="cover" />
    <LinearGradient
      colors={[
        'rgba(15, 14, 13, 0.90)',
        'rgba(15, 14, 13, 0.72)',
        'rgba(15, 14, 13, 0.28)',
      ]}
      start={{ x: 0, y: 0.5 }}
      end={{ x: 1, y: 0.5 }}
      style={StyleSheet.absoluteFill}
    />
    <LinearGradient
      colors={['rgba(15, 14, 13, 0.15)', 'rgba(15, 14, 13, 0.72)']}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
      style={StyleSheet.absoluteFill}
    />
    <View style={[styles.bannerContent, compact && styles.bannerContentCompact]}>
      <View style={styles.bannerTextCol}>
        <View style={styles.bannerEyebrowRow}>
          <View style={styles.eyebrowLine} />
          <Text style={styles.bannerEyebrow}>{eyebrow}</Text>
        </View>
        <Text style={[styles.bannerTitle, compact && styles.bannerTitleCompact]}>{title}</Text>
        <Text style={[styles.bannerSub, compact && styles.bannerSubCompact]}>{subtitle}</Text>
        {children}
      </View>
      {rightSlot ? <View style={styles.bannerRight}>{rightSlot}</View> : null}
    </View>
  </View>
);

// ─── Section Eyebrow / Label ──────────────────────────────────────────────────
export const SectionLabel: React.FC<{
  children: React.ReactNode;
  style?: any;
  onCream?: boolean;
}> = ({ children, style, onCream = false }) => (
  <Text style={[styles.sectionLabel, onCream && { color: STUDIO.mutedOnCream }, style]}>
    {children}
  </Text>
);

// ─── Status Badge ─────────────────────────────────────────────────────────────
export const Badge: React.FC<{
  label: string;
  tone?: 'neutral' | 'brand' | 'positive' | 'warning' | 'danger' | 'cream';
  icon?: keyof typeof Ionicons.glyphMap;
}> = ({ label, tone = 'neutral', icon }) => {
  const palette =
    tone === 'brand'
      ? { bg: STUDIO.brandSoft, border: STUDIO.brandBorder, text: STUDIO.brandBright }
      : tone === 'positive'
        ? { bg: STUDIO.positiveSoft, border: STUDIO.positiveBorder, text: STUDIO.positive }
        : tone === 'warning'
          ? { bg: STUDIO.warningSoft, border: STUDIO.warningBorder, text: STUDIO.warning }
          : tone === 'danger'
            ? { bg: STUDIO.dangerSoft, border: STUDIO.dangerBorder, text: STUDIO.danger }
            : tone === 'cream'
              ? { bg: STUDIO.cream, border: STUDIO.creamBorder, text: STUDIO.inkOnCream }
              : { bg: STUDIO.surfaceElevated, border: STUDIO.borderStrong, text: STUDIO.textSecondary };

  return (
    <View style={[styles.badge, { backgroundColor: palette.bg, borderColor: palette.border }]}>
      {icon ? <Ionicons name={icon} size={11} color={palette.text} /> : null}
      <Text style={[styles.badgeText, { color: palette.text }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
};

// ─── Button (44px+ minimum touch target for mobile comfort) ───────────────────
export const StudioButton: React.FC<{
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'copper' | 'secondary' | 'ghost' | 'danger' | 'creamOutline';
  icon?: keyof typeof Ionicons.glyphMap;
  iconPosition?: 'left' | 'right';
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle | ViewStyle[] | any;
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
    variant === 'copper'
      ? styles.btnCopper
      : variant === 'primary'
        ? styles.btnPrimary
        : variant === 'secondary'
          ? styles.btnSecondary
          : variant === 'danger'
            ? styles.btnDanger
            : variant === 'creamOutline'
              ? styles.btnCreamOutline
              : styles.btnGhost;

  const textColor =
    variant === 'copper'
      ? '#16110D'
      : variant === 'primary'
        ? STUDIO.accentText
        : variant === 'danger'
          ? STUDIO.danger
          : variant === 'creamOutline'
            ? STUDIO.inkOnCream
            : variant === 'ghost'
              ? STUDIO.textSecondary
              : STUDIO.text;

  return (
    <TouchableOpacity
      {...webAttr({ hmBtn: 'true' })}
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.85}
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
          <Text style={[styles.btnText, { color: textColor }]} numberOfLines={1}>
            {label}
          </Text>
          {icon && iconPosition === 'right' ? (
            <Ionicons name={icon} size={16} color={textColor} />
          ) : null}
        </>
      )}
    </TouchableOpacity>
  );
};

// ─── Linear Progress Bar ──────────────────────────────────────────────────────
export const ProgressBar: React.FC<{
  percent: number;
  color?: string;
  height?: number;
  trackColor?: string;
  markerPercent?: number;
  markerColor?: string;
}> = ({
  percent,
  color = STUDIO.brand,
  height = 5,
  trackColor = 'rgba(244, 237, 226, 0.08)',
  markerPercent,
  markerColor = STUDIO.cream,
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
              height: height + 8,
              top: -4,
              backgroundColor: markerColor,
            },
          ]}
        />
      ) : null}
    </View>
  );
};

// ─── Real SVG Circular Progress Ring ──────────────────────────────────────────
export const RingProgress: React.FC<{
  percent: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  trackColor?: string;
  children?: React.ReactNode;
}> = ({
  percent,
  size = 64,
  strokeWidth = 5,
  color = STUDIO.brand,
  trackColor = 'rgba(244, 237, 226, 0.10)',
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

// ─── 6-Axis Radar / Hexagonal Comparison Chart ────────────────────────────────
export interface RadarDatum {
  label: string;
  shortLabel?: string;
  present: number; // 0-10
  future?: number; // 0-10
}

export const RadarProfileChart: React.FC<{
  data: RadarDatum[];
  size: number;
  showFuture?: boolean;
}> = ({ data, size, showFuture = true }) => {
  const safeSize = Math.max(220, Math.min(size, 360));
  const cx = safeSize / 2;
  const cy = safeSize / 2;
  const labelMargin = safeSize < 260 ? 52 : 62;
  const maxR = safeSize / 2 - labelMargin;
  const levels = [0.25, 0.5, 0.75, 1];
  const n = data.length;

  const pointAt = (idx: number, ratio: number) => {
    const angle = (Math.PI * 2 * idx) / n - Math.PI / 2;
    return {
      x: cx + Math.cos(angle) * maxR * ratio,
      y: cy + Math.sin(angle) * maxR * ratio,
    };
  };

  const toPoly = (ratios: number[]) =>
    ratios
      .map((r, i) => {
        const pt = pointAt(i, Math.max(0.05, Math.min(1, r)));
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(' ');

  const presentPoly = toPoly(data.map((d) => d.present / 10));
  const futurePoly = toPoly(data.map((d) => (d.future ?? d.present) / 10));

  return (
    <View style={{ alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={safeSize} height={safeSize}>
        {/* Concentric grid rings */}
        {levels.map((lv) => (
          <Polygon
            key={`lv-${lv}`}
            points={toPoly(data.map(() => lv))}
            fill="none"
            stroke="rgba(244, 237, 226, 0.08)"
            strokeWidth={1}
          />
        ))}

        {/* Axis spokes */}
        {data.map((_, i) => {
          const end = pointAt(i, 1);
          return (
            <Line
              key={`spoke-${i}`}
              x1={cx}
              y1={cy}
              x2={end.x}
              y2={end.y}
              stroke="rgba(244, 237, 226, 0.07)"
              strokeWidth={1}
            />
          );
        })}

        {/* Future polygon */}
        {showFuture ? (
          <Polygon
            points={futurePoly}
            fill="rgba(107, 165, 150, 0.18)"
            stroke={STUDIO.positive}
            strokeWidth={1.75}
          />
        ) : null}

        {/* Baseline polygon */}
        <Polygon
          points={presentPoly}
          fill="rgba(212, 138, 90, 0.22)"
          stroke={STUDIO.brand}
          strokeWidth={2}
        />

        {/* Vertex markers */}
        {data.map((d, i) => {
          const pPt = pointAt(i, d.present / 10);
          return (
            <G key={`dot-${d.label}`}>
              {showFuture && d.future !== undefined ? (
                <Circle
                  cx={pointAt(i, d.future / 10).x}
                  cy={pointAt(i, d.future / 10).y}
                  r={3}
                  fill={STUDIO.positive}
                />
              ) : null}
              <Circle
                cx={pPt.x}
                cy={pPt.y}
                r={3.5}
                fill={STUDIO.bg}
                stroke={STUDIO.brandBright}
                strokeWidth={2}
              />
            </G>
          );
        })}

        {/* Labels — always concise shortLabel to guarantee zero SVG edge clipping */}
        {data.map((d, i) => {
          const lPt = pointAt(i, 1.18);
          const anchor =
            Math.abs(lPt.x - cx) < 12 ? 'middle' : lPt.x > cx ? 'start' : 'end';
          const lbl = d.shortLabel || d.label;
          return (
            <SvgText
              key={`lbl-${d.label}`}
              x={lPt.x}
              y={lPt.y + 3.5}
              fill={STUDIO.textSecondary}
              fontSize={safeSize < 260 ? '9.5' : '11'}
              fontWeight="600"
              textAnchor={anchor}
            >
              {lbl}
            </SvgText>
          );
        })}
      </Svg>

      <View style={styles.radarLegend}>
        <View style={styles.radarLegendItem}>
          <View style={[styles.radarSwatch, { backgroundColor: STUDIO.brand }]} />
          <Text style={styles.radarLegendTxt}>Baseline</Text>
        </View>
        {showFuture ? (
          <View style={styles.radarLegendItem}>
            <View style={[styles.radarSwatch, { backgroundColor: STUDIO.positive }]} />
            <Text style={styles.radarLegendTxt}>12-Week Target</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
};

// ─── Loading / Empty / Error States ───────────────────────────────────────────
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
          variant="copper"
          style={{ marginTop: 20, minWidth: 190 }}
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
  cardBase: {
    borderRadius: STUDIO.radius.lg,
    borderWidth: 1,
  },
  cardDefault: {
    backgroundColor: STUDIO.surface,
    borderColor: STUDIO.border,
  },
  cardElevated: {
    backgroundColor: STUDIO.surfaceElevated,
    borderColor: STUDIO.borderStrong,
  },
  cardInset: {
    backgroundColor: STUDIO.surfaceInset,
    borderColor: STUDIO.borderSubtle,
  },
  cardCream: {
    backgroundColor: STUDIO.cream,
    borderColor: STUDIO.creamBorder,
  },
  cardCopper: {
    backgroundColor: 'rgba(212, 138, 90, 0.10)',
    borderColor: STUDIO.brandBorder,
  },
  cardPadded: {
    padding: 20,
  },

  bannerOuter: {
    borderRadius: STUDIO.radius.xl,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: STUDIO.surface,
    borderWidth: 1,
    borderColor: STUDIO.borderStrong,
  },
  bannerImage: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
  bannerContent: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 18,
    padding: 24,
  },
  bannerContentCompact: {
    padding: 18,
    gap: 14,
  },
  bannerTextCol: {
    flex: 1,
    minWidth: 200,
    gap: 8,
  },
  bannerEyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  eyebrowLine: {
    width: 18,
    height: 1.5,
    backgroundColor: STUDIO.brand,
  },
  bannerEyebrow: {
    color: STUDIO.brandBright,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  bannerTitle: {
    color: STUDIO.text,
    fontFamily: FONTS.serif,
    fontSize: 32,
    fontWeight: '500',
    letterSpacing: -0.6,
    lineHeight: 37,
  },
  bannerTitleCompact: {
    fontSize: 25,
    lineHeight: 30,
  },
  bannerSub: {
    color: 'rgba(246, 241, 233, 0.80)',
    fontSize: 13.5,
    lineHeight: 20,
    maxWidth: 480,
  },
  bannerSubCompact: {
    fontSize: 13,
    lineHeight: 19,
  },
  bannerRight: {
    alignItems: 'flex-end',
  },

  sectionLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: STUDIO.textMuted,
    letterSpacing: 1.25,
    textTransform: 'uppercase',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: STUDIO.radius.pill,
    borderWidth: 1,
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.65,
    textTransform: 'uppercase',
  },

  btnBase: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    paddingHorizontal: 18,
    borderRadius: STUDIO.radius.md,
    ...STUDIO.webPointer,
  },
  btnPrimary: {
    backgroundColor: STUDIO.accent,
  },
  btnCopper: {
    backgroundColor: STUDIO.brand,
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
  btnCreamOutline: {
    backgroundColor: 'rgba(26, 22, 19, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(26, 22, 19, 0.20)',
  },
  btnGhost: {
    backgroundColor: 'transparent',
  },
  btnDisabled: {
    opacity: 0.45,
  },
  btnText: {
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: 0.15,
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
    width: 2.5,
    borderRadius: 2,
    marginLeft: -1.25,
  },

  radarLegend: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
    marginTop: 8,
  },
  radarLegendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  radarSwatch: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  radarLegendTxt: {
    color: STUDIO.textSecondary,
    fontSize: 11.5,
    fontWeight: '600',
  },

  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingVertical: 56,
  },
  centerStateSub: {
    color: STUDIO.textSecondary,
    fontSize: 13,
    fontWeight: '500',
    marginTop: 12,
  },
  feedbackIconWrap: {
    width: 54,
    height: 54,
    borderRadius: STUDIO.radius.lg,
    backgroundColor: STUDIO.surfaceElevated,
    borderWidth: 1,
    borderColor: STUDIO.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  feedbackTitle: {
    color: STUDIO.text,
    fontFamily: FONTS.serif,
    fontSize: 24,
    fontWeight: '500',
    textAlign: 'center',
    marginBottom: 8,
  },
  feedbackMessage: {
    color: STUDIO.textSecondary,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 360,
  },
});
