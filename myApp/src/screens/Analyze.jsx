import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Image,
  ScrollView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import Svg, {
  Path,
  Circle,
  Defs,
  LinearGradient as SvgLinearGradient,
  Stop,
  Line,
  G,
  Text as SvgText,
} from 'react-native-svg';

import { useAuth } from '../context/AuthContext';
import { useSurvey } from '../context/useSurvey';
import { analyzeHair, getAnalytics } from '../components/callables';
import { STUDIO, getScoreTone } from '../theme/tokens';
import AppShell from '../components/AppShell';
import {
  Badge,
  Card,
  FeedbackState,
  LoadingState,
  ProgressBar,
  RingProgress,
  SectionLabel,
  StudioButton,
} from '../components/ui/Primitives';

const CACHE_KEY = 'hairAnalysisData';
const METRIC_KEYS = ['Hairline', 'Density', 'Scalp Health', 'Thickness', 'Shed Control', 'DHT Blocking'];

const createSmoothLine = (pts) => {
  if (pts.length < 2) return '';
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  const t = 0.28;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3Pt = pts[Math.min(pts.length - 1, i + 2)];
    d +=
      ` C ${(p1.x + (p2.x - p0.x) * t).toFixed(1)} ${(p1.y + (p2.y - p0.y) * t).toFixed(1)},` +
      ` ${(p2.x - (p3Pt.x - p1.x) * t).toFixed(1)} ${(p2.y - (p3Pt.y - p1.y) * t).toFixed(1)},` +
      ` ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
};

const createFillPath = (pts, bottomY) => {
  if (pts.length < 2) return '';
  const line = createSmoothLine(pts);
  return `${line} L ${pts[pts.length - 1].x.toFixed(1)} ${bottomY} L ${pts[0].x.toFixed(1)} ${bottomY} Z`;
};

const safeNum = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

const MetricTile = ({ label, score, delta, widthStyle }) => {
  const tone = getScoreTone(score);
  return (
    <Card style={[s.metricCard, widthStyle]}>
      <View style={s.metricTop}>
        <Text style={s.metricLabel} numberOfLines={1}>
          {label}
        </Text>
        {delta !== undefined && delta !== null ? (
          <View style={s.deltaTag}>
            <Text style={s.deltaTagTxt}>+{delta.toFixed(1)}</Text>
          </View>
        ) : (
          <Text style={[s.toneLabel, { color: tone.color }]}>{tone.label}</Text>
        )}
      </View>
      <View style={s.metricScoreRow}>
        <Text style={[s.metricScore, STUDIO.tabular]}>{score.toFixed(1)}</Text>
        <Text style={s.metricOutOf}>/10</Text>
      </View>
      <ProgressBar percent={score * 10} color={tone.color} height={3} trackColor={STUDIO.borderSubtle} />
    </Card>
  );
};

const HeroSummary = ({ label, score, baseline, subtitle, accentColor = STUDIO.brand }) => (
  <Card style={s.heroCard}>
    <View style={s.heroInner}>
      <View style={{ flex: 1 }}>
        <SectionLabel style={{ marginBottom: 10 }}>{label}</SectionLabel>
        <View style={s.heroScoreRow}>
          <Text style={[s.heroScore, STUDIO.tabular]}>{score.toFixed(1)}</Text>
          <Text style={s.heroOutOf}>/10</Text>
        </View>
        {baseline !== undefined ? (
          <Text style={s.heroMeta}>
            Up from {baseline.toFixed(1)} ({score - baseline >= 0 ? '+' : ''}
            {(score - baseline).toFixed(1)} pts)
          </Text>
        ) : (
          <Text style={s.heroMeta}>{subtitle}</Text>
        )}
      </View>
      <RingProgress
        percent={score * 10}
        size={68}
        strokeWidth={5}
        color={accentColor}
        trackColor={STUDIO.border}
      >
        <Text style={[s.ringText, STUDIO.tabular]}>{Math.round(score * 10)}%</Text>
      </RingProgress>
    </View>
    <View style={{ marginTop: 18 }}>
      <ProgressBar
        percent={score * 10}
        color={accentColor}
        height={4}
        trackColor={STUDIO.borderSubtle}
        markerPercent={baseline !== undefined ? baseline * 10 : undefined}
      />
    </View>
  </Card>
);

// ─── Overview (Page 1: Present Analysis) ──────────────────────────────────────
const PresentView = ({ data, onNext, isDesktop, isTablet }) => {
  const p = data.present || {};
  const overall = safeNum(p['Overall Hair']);
  const potential = safeNum(p['Maxxing Potential']);
  const metricWidth = isDesktop
    ? { width: '32.3%', flexGrow: 1 }
    : isTablet
      ? { width: '48.8%', flexGrow: 1 }
      : { width: '47.8%', flexGrow: 1 };

  return (
    <View style={s.pageBody}>
      <View style={s.headerBlock}>
        <Badge label="PRESENT ANALYSIS" tone="brand" icon="scan-outline" />
        <Text style={s.pageTitle}>Baseline Hair Profile</Text>
        <Text style={s.pageSub}>
          Structured clinical assessment derived from your front, side, and crown images.
        </Text>
      </View>

      <View style={[s.heroGrid, isTablet || isDesktop ? s.row : s.col]}>
        <View style={{ flex: 1 }}>
          <HeroSummary
            label="Overall Hair Score"
            score={overall}
            subtitle="Composite index across six core indicators"
            accentColor={STUDIO.brand}
          />
        </View>
        <View style={{ flex: 1 }}>
          <HeroSummary
            label="Maxxing Potential"
            score={potential}
            subtitle="Achievable ceiling with consistent protocol adherence"
            accentColor={STUDIO.positive}
          />
        </View>
      </View>

      <View style={s.sectionHeaderRow}>
        <SectionLabel>Metric Breakdown</SectionLabel>
        <Text style={s.sectionHint}>Scored on a 10-point scale</Text>
      </View>

      <View style={s.metricsGrid}>
        {METRIC_KEYS.map((k) => (
          <MetricTile key={k} label={k} score={safeNum(p[k])} widthStyle={metricWidth} />
        ))}
      </View>

      <View style={s.footerActions}>
        <View style={{ flex: 1 }} />
        <StudioButton
          label="Next"
          icon="arrow-forward"
          onPress={onNext}
          style={{ minWidth: 160 }}
        />
      </View>
    </View>
  );
};

// ─── Projected (Page 2: Future Potential) ────────────────────────────────────
const FutureView = ({ data, onNext, onBack, isDesktop, isTablet }) => {
  const f = data.future || {};
  const p = data.present || {};
  const metricWidth = isDesktop
    ? { width: '32.3%', flexGrow: 1 }
    : isTablet
      ? { width: '48.8%', flexGrow: 1 }
      : { width: '47.8%', flexGrow: 1 };

  return (
    <View style={s.pageBody}>
      <View style={s.headerBlock}>
        <Badge label="FUTURE POTENTIAL" tone="positive" icon="trending-up-outline" />
        <Text style={s.pageTitle}>Projected Peak</Text>
        <Text style={s.pageSub}>
          Estimated 12-week outcome assuming full adherence to your daily regimen.
        </Text>
      </View>

      <View style={[s.heroGrid, isTablet || isDesktop ? s.row : s.col]}>
        <View style={{ flex: 1 }}>
          <HeroSummary
            label="Overall Hair Score"
            score={safeNum(f['Overall Hair'])}
            baseline={safeNum(p['Overall Hair'])}
            accentColor={STUDIO.positive}
          />
        </View>
        <View style={{ flex: 1 }}>
          <HeroSummary
            label="Maxxing Potential"
            score={safeNum(f['Maxxing Potential'])}
            baseline={safeNum(p['Maxxing Potential'])}
            accentColor={STUDIO.brand}
          />
        </View>
      </View>

      <View style={s.sectionHeaderRow}>
        <SectionLabel>Projected Gains</SectionLabel>
        <Text style={s.sectionHint}>Vertical marker indicates baseline</Text>
      </View>

      <View style={s.metricsGrid}>
        {METRIC_KEYS.map((k) => {
          const cur = safeNum(p[k]);
          const fut = safeNum(f[k]);
          return (
            <MetricTile
              key={k}
              label={k}
              score={fut}
              delta={Math.max(0, fut - cur)}
              widthStyle={metricWidth}
            />
          );
        })}
      </View>

      <View style={s.footerActions}>
        <StudioButton
          label="Back"
          variant="secondary"
          icon="arrow-back"
          iconPosition="left"
          onPress={onBack}
        />
        <StudioButton
          label="Next"
          icon="arrow-forward"
          onPress={onNext}
          style={{ minWidth: 160 }}
        />
      </View>
    </View>
  );
};

// ─── Trajectory (Page 3: 12-Week Projection & Comparison Table) ──────────────
const TrajectoryView = ({ data, onBack, onDashboard, improvementMetric, contentWidth }) => {
  const gd = Array.isArray(data.graph) && data.graph.length > 0 ? data.graph : [5.0, 5.5, 6.2];
  const p = data.present || {};
  const f = data.future || {};

  const chartW = Math.max(260, Math.min(contentWidth - 42, 920));
  const chartH = 230;
  const pad = { l: 38, r: 16, t: 18, b: 32 };
  const plotW = chartW - pad.l - pad.r;
  const plotH = chartH - pad.t - pad.b;

  const rawMin = Math.min(...gd);
  const rawMax = Math.max(...gd);
  const yMin = Math.max(0, Math.floor(rawMin * 2) / 2 - 0.5);
  const yMax = Math.min(10, Math.ceil(rawMax * 2) / 2 + 0.5);
  const yR = yMax - yMin || 1;

  const yStep = (yMax - yMin) / 4;
  const yGrid = Array.from({ length: 5 }, (_, i) => {
    const v = yMin + i * yStep;
    return { y: pad.t + (1 - (v - yMin) / yR) * plotH, lbl: v.toFixed(1) };
  });

  const pts = gd.map((v, i) => ({
    x: pad.l + (i / Math.max(gd.length - 1, 1)) * plotW,
    y: pad.t + (1 - (v - yMin) / yR) * plotH,
    v,
  }));

  const lineD = createSmoothLine(pts);
  const fillD = createFillPath(pts, pad.t + plotH);

  const diffs = METRIC_KEYS.map((k) => {
    const cur = safeNum(p[k]);
    const fut = safeNum(f[k]);
    return { label: k, present: cur, future: fut, delta: fut - cur };
  }).sort((a, b) => b.delta - a.delta);

  const netGain = gd[gd.length - 1] - gd[0];

  return (
    <View style={s.pageBody}>
      <View style={s.headerBlock}>
        <Badge label="12-WEEK PROJECTION" tone="brand" icon="analytics-outline" />
        <Text style={s.pageTitle}>Growth Trajectory</Text>
        <Text style={s.pageSub}>
          Expected weekly composite progression from {gd[0].toFixed(1)} to{' '}
          {gd[gd.length - 1].toFixed(1)} (+{netGain.toFixed(1)} pts).
        </Text>
      </View>

      <Card style={s.chartCard}>
        <View style={s.chartHeaderRow}>
          <View>
            <SectionLabel>Composite Score Index</SectionLabel>
            <Text style={[s.chartKpi, STUDIO.tabular]}>
              {gd[0].toFixed(1)} → {gd[gd.length - 1].toFixed(1)}
            </Text>
          </View>
          <Badge label={`+${netGain.toFixed(1)} pts`} tone="positive" />
        </View>

        <Svg width={chartW} height={chartH}>
          <Defs>
            <SvgLinearGradient id="studioAreaFill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={STUDIO.brand} stopOpacity="0.20" />
              <Stop offset="100%" stopColor={STUDIO.brand} stopOpacity="0.00" />
            </SvgLinearGradient>
          </Defs>

          {yGrid.map((g, i) => (
            <G key={`y${i}`}>
              <Line
                x1={pad.l}
                y1={g.y}
                x2={chartW - pad.r}
                y2={g.y}
                stroke={STUDIO.borderSubtle}
                strokeDasharray="3 3"
                strokeWidth={1}
              />
              <SvgText
                x={pad.l - 10}
                y={g.y + 3.5}
                fill={STUDIO.textMuted}
                fontSize="10"
                textAnchor="end"
              >
                {g.lbl}
              </SvgText>
            </G>
          ))}

          <SvgText
            x={pad.l}
            y={chartH - 8}
            fill={STUDIO.textMuted}
            fontSize="10"
            textAnchor="start"
          >
            Week 1
          </SvgText>
          <SvgText
            x={pad.l + plotW / 2}
            y={chartH - 8}
            fill={STUDIO.textMuted}
            fontSize="10"
            textAnchor="middle"
          >
            Week 6
          </SvgText>
          <SvgText
            x={chartW - pad.r}
            y={chartH - 8}
            fill={STUDIO.textMuted}
            fontSize="10"
            textAnchor="end"
          >
            Week 12
          </SvgText>

          {fillD ? <Path d={fillD} fill="url(#studioAreaFill)" /> : null}
          {lineD ? (
            <Path
              d={lineD}
              stroke={STUDIO.brand}
              strokeWidth={2.25}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}

          {pts.map((pt, i) => {
            const isEndpoint = i === 0 || i === pts.length - 1;
            return (
              <Circle
                key={`pt${i}`}
                cx={pt.x}
                cy={pt.y}
                r={isEndpoint ? 4 : 2.5}
                fill={isEndpoint ? STUDIO.bg : STUDIO.brand}
                stroke={STUDIO.brand}
                strokeWidth={isEndpoint ? 2 : 0}
              />
            );
          })}
        </Svg>
      </Card>

      <View style={s.sectionHeaderRow}>
        <SectionLabel>Baseline vs. Projected</SectionLabel>
        <Text style={s.sectionHint}>Sorted by highest opportunity</Text>
      </View>

      <Card padded={false} style={s.tableCard}>
        {diffs.map((d, i) => (
          <View
            key={d.label}
            style={[s.tableRow, i < diffs.length - 1 && s.tableRowBorder]}
          >
            <View style={s.tableLeft}>
              <Text style={s.tableLabel}>{d.label}</Text>
              <View style={s.tableBarWrap}>
                <ProgressBar
                  percent={d.future * 10}
                  markerPercent={d.present * 10}
                  color={STUDIO.positive}
                  trackColor={STUDIO.borderSubtle}
                  height={4}
                />
              </View>
            </View>
            <View style={s.tableRight}>
              <Text style={[s.tableOld, STUDIO.tabular]}>{d.present.toFixed(1)}</Text>
              <Ionicons name="arrow-forward" size={12} color={STUDIO.textMuted} />
              <Text style={[s.tableNew, STUDIO.tabular]}>{d.future.toFixed(1)}</Text>
              <View style={s.deltaTag}>
                <Text style={[s.deltaTagTxt, STUDIO.tabular]}>
                  +{Math.max(0, d.delta).toFixed(1)}
                </Text>
              </View>
            </View>
          </View>
        ))}
      </Card>

      {improvementMetric ? (
        <Card style={s.insightCard}>
          <View style={s.insightHeader}>
            <Ionicons name="ribbon-outline" size={16} color={STUDIO.brand} />
            <SectionLabel style={{ color: STUDIO.brand }}>Latest Milestone Insight</SectionLabel>
          </View>
          <Text style={s.insightText}>{improvementMetric}</Text>
        </Card>
      ) : null}

      <View style={s.footerActions}>
        <StudioButton
          label="Back"
          variant="secondary"
          icon="arrow-back"
          iconPosition="left"
          onPress={onBack}
        />
        <StudioButton
          label="Continue to Dashboard →"
          onPress={onDashboard}
          style={{ minWidth: 220 }}
        />
      </View>
    </View>
  );
};

// ─── Quick In-Page Scanner (when user enters /Analyze without photos yet) ────
const QuickScanEmptyState = ({ onAnalyzePhotos, onGoSurvey, isTabletOrDesktop }) => {
  const [photos, setPhotos] = useState({ front: null, top: null, side: null });
  const [submitting, setSubmitting] = useState(false);

  const pickPhoto = async (key) => {
    try {
      if (Platform.OS !== 'web') {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: Platform.OS !== 'web',
        quality: 0.8,
      });
      if (!res.canceled && res.assets?.[0]?.uri) {
        setPhotos((prev) => ({ ...prev, [key]: res.assets[0].uri }));
      }
    } catch (e) {
      console.warn('QuickScan pick error:', e);
    }
  };

  const handleRun = async () => {
    if (!photos.front || !photos.top || !photos.side) return;
    setSubmitting(true);
    try {
      await onAnalyzePhotos(photos);
    } finally {
      setSubmitting(false);
    }
  };

  const count = Object.values(photos).filter(Boolean).length;
  const slots = [
    { key: 'front', title: 'Front View', sub: 'Hairline & temples', icon: 'person-outline' },
    { key: 'top', title: 'Top View', sub: 'Crown & density', icon: 'scan-outline' },
    { key: 'side', title: 'Side View', sub: 'Profile & caliber', icon: 'eye-outline' },
  ];

  return (
    <View style={s.pageBody}>
      <View style={s.headerBlock}>
        <Badge label="HAIR SCAN" tone="brand" icon="camera-outline" />
        <Text style={s.pageTitle}>Analyze Your Hair</Text>
        <Text style={s.pageSub}>
          Upload 3 well-lit angles to run local scoring and generate your 12-week baseline report.
        </Text>
      </View>

      <View style={[s.scanGrid, isTabletOrDesktop ? s.row : s.col]}>
        {slots.map((slot) => {
          const uri = photos[slot.key];
          return (
            <TouchableOpacity
              key={slot.key}
              style={[s.scanSlot, uri && s.scanSlotReady, isTabletOrDesktop && { flex: 1 }]}
              onPress={() => pickPhoto(slot.key)}
              activeOpacity={0.85}
            >
              <View style={s.scanPreview}>
                {uri ? (
                  <Image source={{ uri }} style={s.scanThumb} resizeMode="cover" />
                ) : (
                  <Ionicons name={slot.icon} size={24} color={STUDIO.textSecondary} />
                )}
              </View>
              <View style={s.scanMeta}>
                <Text style={s.scanTitle}>{slot.title}</Text>
                <Text style={s.scanSub}>{uri ? 'Ready for analysis' : slot.sub}</Text>
              </View>
              <View style={[s.scanActionPill, uri && s.scanActionPillReady]}>
                <Text style={[s.scanActionTxt, uri && { color: STUDIO.textInverse }]}>
                  {uri ? 'Change' : 'Upload'}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      <Card style={s.scanTipsCard}>
        <View style={s.scanTipsRow}>
          <Ionicons name="sunny-outline" size={16} color={STUDIO.textSecondary} />
          <Text style={s.scanTipsText}>
            Use even overhead lighting, dry hair, and keep the lens roughly 30 cm from your scalp.
          </Text>
        </View>
        <View style={s.scanTipsRow}>
          <Ionicons name="shield-checkmark-outline" size={16} color={STUDIO.textSecondary} />
          <Text style={s.scanTipsText}>
            Scoring runs locally on this device with HairMaxxing-LocalNet-v1.
          </Text>
        </View>
      </Card>

      <View style={s.scanCtaCol}>
        <StudioButton
          label={
            count < 3
              ? `Upload ${3 - count} more photo${3 - count === 1 ? '' : 's'}`
              : 'Run Hair Analysis'
          }
          onPress={handleRun}
          disabled={count < 3}
          loading={submitting}
          icon={count === 3 ? 'arrow-forward' : undefined}
          fullWidth
        />
        <StudioButton
          label="Or complete onboarding profile first"
          variant="ghost"
          onPress={onGoSurvey}
        />
      </View>
    </View>
  );
};

// ─── Main Screen ─────────────────────────────────────────────────────────────
export default function HairRatingsScreen() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= STUDIO.layout.desktopBreakpoint;
  const isTablet = width >= STUDIO.layout.tabletBreakpoint && !isDesktop;
  const contentWidth = Math.min(
    STUDIO.layout.maxContentWidth,
    width - (isDesktop ? STUDIO.layout.sidebarWidth + 48 : 32)
  );

  const [page, setPage] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [analysisData, setAnalysisData] = useState(null);
  const [error, setError] = useState(null);
  const [improvementMetric, setImprovementMetric] = useState(null);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const autoRanPhotosRef = useRef(false);
  const router = useRouter();
  const { cachedUserData, refreshUserStatus } = useAuth();
  const { step4Data, saveAllDataToFirebase } = useSurvey();

  const runAnalysisFromUris = useCallback(
    async (photoMap) => {
      const toPayload = async (uri) => {
        try {
          const result = await manipulateAsync(
            uri,
            [{ resize: { width: 800 } }],
            { compress: 0.8, format: SaveFormat.JPEG, base64: true }
          );
          return result.base64 || result.uri || uri;
        } catch {
          return uri;
        }
      };

      const [frontImage, topImage, sideImage] = await Promise.all([
        toPayload(photoMap.front),
        toPayload(photoMap.top),
        toPayload(photoMap.side),
      ]);

      try {
        await saveAllDataToFirebase();
      } catch {
        // Guest or partial survey save
      }

      const res = await analyzeHair({ frontImage, sideImage, topImage });
      const { present, future, graph } = res.data.data;
      const shaped = { present, future, graph };
      await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(shaped));
      await refreshUserStatus?.();
      setAnalysisData(shaped);
      setError(null);
      setPage(0);
    },
    [refreshUserStatus, saveAllDataToFirebase]
  );

  const reconcileInBackground = useCallback(async () => {
    try {
      const res = await getAnalytics();
      if (res.data?.present) {
        const fresh = {
          present: res.data.present,
          future: res.data.future,
          graph: res.data.graph,
        };
        setAnalysisData((prev) =>
          JSON.stringify(prev) === JSON.stringify(fresh) ? prev : fresh
        );
        setImprovementMetric(res.data.improvementMetric || null);
        AsyncStorage.setItem(CACHE_KEY, JSON.stringify(fresh));
      }
    } catch {
      // Silent fail
    }
  }, []);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      if (cachedUserData?.presentData) {
        const shaped = {
          present: cachedUserData.presentData,
          future: cachedUserData.futureData || {},
          graph: cachedUserData.graphData || [],
        };
        setAnalysisData(shaped);
        setPage(0);
        await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(shaped));
        setIsLoading(false);
        reconcileInBackground();
        return;
      }

      const cached = await AsyncStorage.getItem(CACHE_KEY);
      if (cached) {
        setAnalysisData(JSON.parse(cached));
        setPage(0);
        setIsLoading(false);
        reconcileInBackground();
        return;
      }

      const res = await getAnalytics();
      if (res.data?.present) {
        const shaped = {
          present: res.data.present,
          future: res.data.future,
          graph: res.data.graph,
        };
        setAnalysisData(shaped);
        setImprovementMetric(res.data.improvementMetric || null);
        setPage(0);
        await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(shaped));
        setIsLoading(false);
        return;
      }

      const p = step4Data?.photos;
      if (!autoRanPhotosRef.current && p?.front && p?.top && p?.side) {
        autoRanPhotosRef.current = true;
        await runAnalysisFromUris(p);
        setIsLoading(false);
        return;
      }

      setError('NO_ANALYSIS_YET');
    } catch (e) {
      console.error('Analyze fetch error:', e);
      setError(e?.message || 'Failed to load your analysis.');
    } finally {
      setIsLoading(false);
    }
  }, [cachedUserData, reconcileInBackground, runAnalysisFromUris, step4Data?.photos]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const navigateTo = (target) => {
    if (target === page) return;
    Animated.timing(fadeAnim, { toValue: 0, duration: 110, useNativeDriver: true }).start(() => {
      setPage(target);
      Animated.timing(fadeAnim, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    });
  };

  const tabs = ['Overview', 'Projected', 'Trajectory'];

  return (
    <AppShell activeTab="analysis">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[s.scrollOuter, isDesktop && s.scrollOuterDesktop]}
      >
        <View style={s.container}>
          {isLoading ? (
            <LoadingState label="Analyzing hair profile…" />
          ) : error === 'NO_ANALYSIS_YET' ? (
            <QuickScanEmptyState
              onAnalyzePhotos={runAnalysisFromUris}
              onGoSurvey={() => router.replace('/SurveyNameAge')}
              isTabletOrDesktop={isDesktop || isTablet}
            />
          ) : error ? (
            <FeedbackState
              icon="alert-circle-outline"
              tone="danger"
              title="Couldn't Load Analysis"
              message={error}
              actionLabel="Try Again"
              onAction={loadData}
            />
          ) : analysisData ? (
            <>
              <View style={s.topChrome}>
                <View>
                  <SectionLabel>Assessment Report</SectionLabel>
                  <Text style={s.chromeTitle}>Hair Analysis</Text>
                </View>

                <View style={s.tabBar}>
                  {tabs.map((label, i) => {
                    const active = page === i;
                    return (
                      <TouchableOpacity
                        key={label}
                        onPress={() => navigateTo(i)}
                        style={[s.tabBtn, active && s.tabBtnActive]}
                        activeOpacity={0.8}
                      >
                        <Text style={[s.tabTxt, active && s.tabTxtActive]}>{label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              <Animated.View style={{ opacity: fadeAnim }}>
                {page === 0 ? (
                  <PresentView
                    data={analysisData}
                    onNext={() => navigateTo(1)}
                    isDesktop={isDesktop}
                    isTablet={isTablet}
                  />
                ) : null}
                {page === 1 ? (
                  <FutureView
                    data={analysisData}
                    onNext={() => navigateTo(2)}
                    onBack={() => navigateTo(0)}
                    isDesktop={isDesktop}
                    isTablet={isTablet}
                  />
                ) : null}
                {page === 2 ? (
                  <TrajectoryView
                    data={analysisData}
                    onBack={() => navigateTo(1)}
                    onDashboard={() => router.push('/Dashboard')}
                    improvementMetric={improvementMetric}
                    contentWidth={contentWidth}
                  />
                ) : null}
              </Animated.View>
            </>
          ) : null}
        </View>
      </ScrollView>
    </AppShell>
  );
}

const s = StyleSheet.create({
  scrollOuter: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 40,
  },
  scrollOuterDesktop: {
    paddingHorizontal: 32,
    paddingTop: 28,
    paddingBottom: 56,
  },
  container: {
    width: '100%',
    maxWidth: STUDIO.layout.maxContentWidth,
    alignSelf: 'center',
    flex: 1,
  },

  topChrome: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    gap: 14,
    paddingBottom: 18,
    marginBottom: 24,
    borderBottomWidth: 1,
    borderBottomColor: STUDIO.borderSubtle,
  },
  chromeTitle: {
    color: STUDIO.text,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.4,
    marginTop: 4,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: STUDIO.surface,
    borderWidth: 1,
    borderColor: STUDIO.border,
    borderRadius: STUDIO.radius.md,
    padding: 3,
    gap: 2,
  },
  tabBtn: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: STUDIO.radius.sm,
    ...STUDIO.webPointer,
  },
  tabBtnActive: {
    backgroundColor: STUDIO.surfaceElevated,
  },
  tabTxt: {
    color: STUDIO.textMuted,
    fontSize: 12.5,
    fontWeight: '600',
  },
  tabTxtActive: {
    color: STUDIO.text,
  },

  pageBody: {
    gap: 20,
  },
  headerBlock: {
    gap: 10,
  },
  pageTitle: {
    color: STUDIO.text,
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.7,
    lineHeight: 34,
  },
  pageSub: {
    color: STUDIO.textSecondary,
    fontSize: 14,
    lineHeight: 21,
    maxWidth: 620,
  },

  row: { flexDirection: 'row' },
  col: { flexDirection: 'column' },
  heroGrid: { gap: 14 },
  heroCard: {
    backgroundColor: STUDIO.surface,
  },
  heroInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  heroScoreRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  heroScore: {
    color: STUDIO.text,
    fontSize: 40,
    fontWeight: '700',
    letterSpacing: -1.4,
    lineHeight: 44,
  },
  heroOutOf: {
    color: STUDIO.textMuted,
    fontSize: 14,
    fontWeight: '600',
  },
  heroMeta: {
    color: STUDIO.textSecondary,
    fontSize: 12.5,
    marginTop: 6,
    lineHeight: 18,
  },
  ringText: {
    color: STUDIO.text,
    fontSize: 13,
    fontWeight: '700',
  },

  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  sectionHint: {
    color: STUDIO.textMuted,
    fontSize: 11.5,
    fontWeight: '500',
  },

  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  metricCard: {
    padding: 16,
  },
  metricTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  metricLabel: {
    color: STUDIO.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  toneLabel: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  metricScoreRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3,
    marginBottom: 12,
  },
  metricScore: {
    color: STUDIO.text,
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.9,
  },
  metricOutOf: {
    color: STUDIO.textMuted,
    fontSize: 12,
    fontWeight: '500',
  },
  deltaTag: {
    backgroundColor: STUDIO.positiveSoft,
    borderWidth: 1,
    borderColor: STUDIO.positiveBorder,
    borderRadius: STUDIO.radius.xs,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  deltaTagTxt: {
    color: STUDIO.positive,
    fontSize: 10.5,
    fontWeight: '700',
  },

  chartCard: {
    padding: 20,
    overflow: 'hidden',
  },
  chartHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  chartKpi: {
    color: STUDIO.text,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.5,
    marginTop: 4,
  },

  tableCard: {
    overflow: 'hidden',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    gap: 16,
    flexWrap: 'wrap',
  },
  tableRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: STUDIO.borderSubtle,
  },
  tableLeft: {
    flex: 1,
    minWidth: 140,
    gap: 8,
  },
  tableLabel: {
    color: STUDIO.text,
    fontSize: 13.5,
    fontWeight: '600',
  },
  tableBarWrap: {
    maxWidth: 260,
  },
  tableRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tableOld: {
    color: STUDIO.textMuted,
    fontSize: 13,
    fontWeight: '500',
    minWidth: 26,
    textAlign: 'right',
  },
  tableNew: {
    color: STUDIO.text,
    fontSize: 14,
    fontWeight: '700',
    minWidth: 26,
    textAlign: 'right',
  },

  insightCard: {
    backgroundColor: STUDIO.surfaceElevated,
    borderColor: STUDIO.brandBorder,
  },
  insightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  insightText: {
    color: STUDIO.text,
    fontSize: 14,
    lineHeight: 21,
  },

  footerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 8,
  },

  // Quick Scan empty state
  scanGrid: {
    gap: 12,
    marginTop: 6,
  },
  scanSlot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: STUDIO.surface,
    borderWidth: 1,
    borderColor: STUDIO.border,
    borderRadius: STUDIO.radius.lg,
    padding: 16,
    ...STUDIO.webPointer,
  },
  scanSlotReady: {
    borderColor: STUDIO.brandBorder,
    backgroundColor: STUDIO.surfaceElevated,
  },
  scanPreview: {
    width: 52,
    height: 52,
    borderRadius: STUDIO.radius.md,
    backgroundColor: STUDIO.surfaceInset,
    borderWidth: 1,
    borderColor: STUDIO.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  scanThumb: {
    width: '100%',
    height: '100%',
  },
  scanMeta: {
    flex: 1,
    gap: 2,
  },
  scanTitle: {
    color: STUDIO.text,
    fontSize: 14.5,
    fontWeight: '600',
  },
  scanSub: {
    color: STUDIO.textSecondary,
    fontSize: 12.5,
  },
  scanActionPill: {
    backgroundColor: STUDIO.surfaceElevated,
    borderWidth: 1,
    borderColor: STUDIO.borderStrong,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: STUDIO.radius.sm,
  },
  scanActionPillReady: {
    backgroundColor: STUDIO.accent,
    borderColor: STUDIO.accent,
  },
  scanActionTxt: {
    color: STUDIO.text,
    fontSize: 12,
    fontWeight: '600',
  },
  scanTipsCard: {
    gap: 10,
    backgroundColor: STUDIO.surfaceInset,
  },
  scanTipsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  scanTipsText: {
    color: STUDIO.textSecondary,
    fontSize: 12.5,
    lineHeight: 18,
    flex: 1,
  },
  scanCtaCol: {
    gap: 8,
    maxWidth: 420,
    width: '100%',
    alignSelf: 'center',
    marginTop: 4,
  },
});
