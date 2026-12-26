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
import { FONTS, STUDIO, getScoreTone } from '../theme/tokens';
import AppShell from '../components/AppShell';
import {
  Badge,
  Card,
  EditorialBanner,
  FeedbackState,
  LoadingState,
  ProgressBar,
  RadarProfileChart,
  RingProgress,
  SectionLabel,
  StudioButton,
} from '../components/ui/Primitives';

const SCAN_HERO = require('../assets/editorial-scan.jpg');

const CACHE_KEY = 'hairAnalysisData';
const METRIC_KEYS = [
  'Hairline',
  'Density',
  'Scalp Health',
  'Thickness',
  'Shed Control',
  'DHT Blocking',
];
const SHORT_LABELS = {
  Hairline: 'Hairline',
  Density: 'Density',
  'Scalp Health': 'Scalp',
  Thickness: 'Caliber',
  'Shed Control': 'Shed',
  'DHT Blocking': 'DHT',
};

const safeNum = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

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

const MetricTile = ({ label, score, delta, widthStyle }) => {
  const tone = getScoreTone(score);
  return (
    <Card interactive style={[s.metricCard, widthStyle]}>
      <View style={s.metricTop}>
        <Text style={s.metricLabel} numberOfLines={1}>
          {label}
        </Text>
        {delta !== undefined && delta !== null ? (
          <View style={s.deltaTag}>
            <Text style={[s.deltaTagTxt, STUDIO.tabular]}>+{delta.toFixed(1)}</Text>
          </View>
        ) : (
          <View style={[s.toneDotWrap, { backgroundColor: tone.soft }]}>
            <Text style={[s.toneLabel, { color: tone.color }]}>{tone.label}</Text>
          </View>
        )}
      </View>
      <View style={s.metricScoreRow}>
        <Text style={[s.metricScore, STUDIO.tabular]}>{score.toFixed(1)}</Text>
        <Text style={s.metricOutOf}>/10</Text>
      </View>
      <ProgressBar
        percent={score * 10}
        color={delta !== undefined ? STUDIO.positive : tone.color}
        height={4}
      />
    </Card>
  );
};

// ─── Overview (Page 1: Present Analysis) ──────────────────────────────────────
const PresentView = ({ data, onNext, isDesktop, isTiny }) => {
  const p = data.present || {};
  const f = data.future || {};
  const overall = safeNum(p['Overall Hair']);
  const potential = safeNum(p['Maxxing Potential']);
  const [radarBoxW, setRadarBoxW] = useState(280);

  const radarData = METRIC_KEYS.map((k) => ({
    label: k,
    shortLabel: SHORT_LABELS[k] || k,
    present: safeNum(p[k]),
    future: safeNum(f[k] ?? p[k]),
  }));

  const metricWidth = isDesktop
    ? { width: '32%', flexGrow: 1 }
    : isTiny
      ? { width: '100%' }
      : { width: '48%', flexGrow: 1 };

  return (
    <View style={s.pageBody}>
      <EditorialBanner
        source={SCAN_HERO}
        eyebrow="PRESENT ANALYSIS"
        title="Baseline Hair Profile"
        subtitle="Clinical composite derived from your front, side, and crown perspectives."
        compact={isTiny}
        rightSlot={
          <View style={s.bannerScoreChip}>
            <Text style={s.bannerChipLabel}>COMPOSITE</Text>
            <Text style={[s.bannerChipValue, STUDIO.tabular]}>{overall.toFixed(1)}</Text>
          </View>
        }
      />

      {/* Asymmetric signature spotlight pair: Warm Linen Cream hero + Espresso ring */}
      <View style={[s.heroGrid, isDesktop ? s.row : s.col]}>
        <Card variant="cream" style={[s.heroCard, isDesktop && { flex: 1.15 }]}>
          <View style={s.heroInner}>
            <View style={{ flex: 1, minWidth: 120 }}>
              <SectionLabel onCream style={{ marginBottom: 10 }}>
                Overall Hair Score
              </SectionLabel>
              <View style={s.heroScoreRow}>
                <Text style={[s.heroScoreCream, STUDIO.tabular]}>{overall.toFixed(1)}</Text>
                <Text style={s.heroOutOfCream}>/10</Text>
              </View>
              <Text style={s.heroMetaCream}>
                Indexed across hairline, density, caliber, scalp, shed control &amp; DHT defense.
              </Text>
            </View>
            <RingProgress
              percent={overall * 10}
              size={isTiny ? 62 : 76}
              strokeWidth={6}
              color={STUDIO.brand}
              trackColor="rgba(26, 22, 19, 0.12)"
            >
              <Text style={[s.ringTextCream, STUDIO.tabular]}>{Math.round(overall * 10)}%</Text>
            </RingProgress>
          </View>
          <View style={{ marginTop: 18 }}>
            <ProgressBar
              percent={overall * 10}
              color={STUDIO.brand}
              height={5}
              trackColor="rgba(26, 22, 19, 0.10)"
            />
          </View>
        </Card>

        <Card variant="elevated" style={[s.heroCard, isDesktop && { flex: 0.85 }]}>
          <View style={s.heroInner}>
            <View style={{ flex: 1, minWidth: 120 }}>
              <SectionLabel style={{ color: STUDIO.positive, marginBottom: 10 }}>
                Maxxing Potential
              </SectionLabel>
              <View style={s.heroScoreRow}>
                <Text style={[s.heroScore, STUDIO.tabular]}>{potential.toFixed(1)}</Text>
                <Text style={s.heroOutOf}>/10</Text>
              </View>
              <Text style={s.heroMeta}>
                Achievable ceiling with disciplined daily protocol adherence.
              </Text>
            </View>
            <RingProgress
              percent={potential * 10}
              size={isTiny ? 62 : 76}
              strokeWidth={6}
              color={STUDIO.positive}
            >
              <Text style={[s.ringText, STUDIO.tabular]}>{Math.round(potential * 10)}%</Text>
            </RingProgress>
          </View>
          <View style={{ marginTop: 18 }}>
            <ProgressBar
              percent={potential * 10}
              color={STUDIO.positive}
              height={5}
            />
          </View>
        </Card>
      </View>

      {/* Visual Balance: Radar Profile + Key Insights */}
      <View style={[s.visualSplit, isDesktop ? s.row : s.col]}>
        <Card
          style={[s.radarCard, isDesktop && { flex: 1.05 }]}
          onLayout={() => {}}
        >
          <View style={s.cardHeadingRow}>
            <View>
              <SectionLabel>Six-Axis Balance</SectionLabel>
              <Text style={s.cardSerifTitle}>Profile Geometry</Text>
            </View>
            <Badge label="Live" tone="brand" />
          </View>
          <View
            style={{ width: '100%', alignItems: 'center', marginTop: 6 }}
            onLayout={(e) => {
              const w = e.nativeEvent.layout.width;
              if (w > 0) setRadarBoxW(Math.min(w, 330));
            }}
          >
            <RadarProfileChart data={radarData} size={radarBoxW} showFuture />
          </View>
        </Card>

        <View style={[s.summaryStack, isDesktop && { flex: 0.95 }]}>
          <View style={s.sectionHeaderRow}>
            <SectionLabel>Indicator Breakdown</SectionLabel>
            <Text style={s.sectionHint}>10-pt scale</Text>
          </View>
          <View style={s.metricsGrid}>
            {METRIC_KEYS.map((k) => (
              <MetricTile
                key={k}
                label={k}
                score={safeNum(p[k])}
                widthStyle={isDesktop ? { width: '48%', flexGrow: 1 } : metricWidth}
              />
            ))}
          </View>
        </View>
      </View>

      <View style={s.footerActions}>
        <StudioButton
          label="Next"
          variant="copper"
          icon="arrow-forward"
          onPress={onNext}
          style={isTiny ? { width: '100%' } : { minWidth: 180 }}
        />
      </View>
    </View>
  );
};

// ─── Projected (Page 2: Future Potential) ────────────────────────────────────
const FutureView = ({ data, onNext, onBack, isDesktop, isTiny }) => {
  const f = data.future || {};
  const p = data.present || {};
  const overallDelta = Math.max(0, safeNum(f['Overall Hair']) - safeNum(p['Overall Hair']));
  const potDelta = Math.max(0, safeNum(f['Maxxing Potential']) - safeNum(p['Maxxing Potential']));

  const metricWidth = isDesktop
    ? { width: '32%', flexGrow: 1 }
    : isTiny
      ? { width: '100%' }
      : { width: '48%', flexGrow: 1 };

  return (
    <View style={s.pageBody}>
      <View style={s.headerInline}>
        <Badge label="FUTURE POTENTIAL" tone="positive" icon="trending-up-outline" />
        <Text style={[s.serifPageTitle, isTiny && { fontSize: 26 }]}>Projected Peak</Text>
        <Text style={s.pageSub}>
          Estimated 12-week outcome assuming full adherence to your scheduled treatments and wash cadence.
        </Text>
      </View>

      <View style={[s.heroGrid, isDesktop ? s.row : s.col]}>
        <Card variant="cream" style={[s.heroCard, isDesktop && { flex: 1 }]}>
          <View style={s.heroInner}>
            <View style={{ flex: 1, minWidth: 120 }}>
              <SectionLabel onCream style={{ marginBottom: 10 }}>
                Target Overall Score
              </SectionLabel>
              <View style={s.heroScoreRow}>
                <Text style={[s.heroScoreCream, STUDIO.tabular]}>
                  {safeNum(f['Overall Hair']).toFixed(1)}
                </Text>
                <Text style={s.heroOutOfCream}>/10</Text>
              </View>
              <Text style={s.heroMetaCream}>
                +{overallDelta.toFixed(1)} pts above {safeNum(p['Overall Hair']).toFixed(1)} baseline
              </Text>
            </View>
            <RingProgress
              percent={safeNum(f['Overall Hair']) * 10}
              size={isTiny ? 62 : 76}
              strokeWidth={6}
              color={STUDIO.positive}
              trackColor="rgba(26, 22, 19, 0.12)"
            >
              <Text style={[s.ringTextCream, STUDIO.tabular]}>+{overallDelta.toFixed(1)}</Text>
            </RingProgress>
          </View>
          <View style={{ marginTop: 18 }}>
            <ProgressBar
              percent={safeNum(f['Overall Hair']) * 10}
              markerPercent={safeNum(p['Overall Hair']) * 10}
              markerColor={STUDIO.inkOnCream}
              color={STUDIO.positive}
              height={5}
              trackColor="rgba(26, 22, 19, 0.10)"
            />
          </View>
        </Card>

        <Card variant="copper" style={[s.heroCard, isDesktop && { flex: 1 }]}>
          <View style={s.heroInner}>
            <View style={{ flex: 1, minWidth: 120 }}>
              <SectionLabel style={{ color: STUDIO.brandBright, marginBottom: 10 }}>
                Projected Potential
              </SectionLabel>
              <View style={s.heroScoreRow}>
                <Text style={[s.heroScore, STUDIO.tabular]}>
                  {safeNum(f['Maxxing Potential']).toFixed(1)}
                </Text>
                <Text style={s.heroOutOf}>/10</Text>
              </View>
              <Text style={s.heroMeta}>
                +{potDelta.toFixed(1)} pts from {safeNum(p['Maxxing Potential']).toFixed(1)} baseline
              </Text>
            </View>
            <RingProgress
              percent={safeNum(f['Maxxing Potential']) * 10}
              size={isTiny ? 62 : 76}
              strokeWidth={6}
              color={STUDIO.brand}
            >
              <Text style={[s.ringText, STUDIO.tabular]}>+{potDelta.toFixed(1)}</Text>
            </RingProgress>
          </View>
          <View style={{ marginTop: 18 }}>
            <ProgressBar
              percent={safeNum(f['Maxxing Potential']) * 10}
              markerPercent={safeNum(p['Maxxing Potential']) * 10}
              color={STUDIO.brand}
              height={5}
            />
          </View>
        </Card>
      </View>

      <View style={s.sectionHeaderRow}>
        <SectionLabel>Projected Gains by Indicator</SectionLabel>
        <Text style={s.sectionHint}>12-week target deltas</Text>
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

      <View style={[s.footerActions, isTiny && s.footerStack]}>
        <StudioButton
          label="Back"
          variant="secondary"
          icon="arrow-back"
          iconPosition="left"
          onPress={onBack}
          fullWidth={isTiny}
        />
        <StudioButton
          label="Next"
          variant="copper"
          icon="arrow-forward"
          onPress={onNext}
          style={isTiny ? { width: '100%' } : { minWidth: 170 }}
        />
      </View>
    </View>
  );
};

// ─── Trajectory (Page 3: Interactive 12-Week Projection Chart) ───────────────
const TrajectoryView = ({ data, onBack, onDashboard, improvementMetric, isTiny }) => {
  const gd = Array.isArray(data.graph) && data.graph.length > 0 ? data.graph : [5.0, 5.5, 6.2];
  const p = data.present || {};
  const f = data.future || {};

  const [chartBoxW, setChartBoxW] = useState(280);
  const [activeIdx, setActiveIdx] = useState(gd.length - 1);

  const chartW = Math.max(230, chartBoxW);
  const chartH = isTiny ? 195 : 236;
  const pad = { l: 34, r: 14, t: 20, b: 30 };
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
  const selectedVal = gd[Math.min(activeIdx, gd.length - 1)] ?? gd[gd.length - 1];
  const selectedPt = pts[Math.min(activeIdx, pts.length - 1)] ?? pts[pts.length - 1];

  return (
    <View style={s.pageBody}>
      <View style={s.headerInline}>
        <Badge label="12-WEEK PROJECTION" tone="brand" icon="analytics-outline" />
        <Text style={[s.serifPageTitle, isTiny && { fontSize: 26 }]}>Growth Trajectory</Text>
        <Text style={s.pageSub}>
          Interactive weekly composite projection from {gd[0].toFixed(1)} to{' '}
          {gd[gd.length - 1].toFixed(1)} (+{netGain.toFixed(1)} pts). Tap any point below to inspect.
        </Text>
      </View>

      <Card style={s.chartCard}>
        <View style={s.chartHeaderRow}>
          <View>
            <SectionLabel>Composite Score Index</SectionLabel>
            <Text style={[s.chartKpi, STUDIO.tabular]}>
              Week {activeIdx + 1}: {selectedVal.toFixed(1)}
              <Text style={s.chartKpiSub}> / 10</Text>
            </Text>
          </View>
          <Badge label={`+${netGain.toFixed(1)} pts total`} tone="positive" />
        </View>

        <View
          style={{ width: '100%', overflow: 'hidden' }}
          onLayout={(e) => {
            const w = e.nativeEvent.layout.width;
            if (w > 0) setChartBoxW(w);
          }}
        >
          <Svg width={chartW} height={chartH}>
            <Defs>
              <SvgLinearGradient id="atelierAreaFill" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor={STUDIO.brand} stopOpacity="0.28" />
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
                  stroke="rgba(244, 237, 226, 0.07)"
                  strokeDasharray="3 4"
                  strokeWidth={1}
                />
                <SvgText
                  x={pad.l - 8}
                  y={g.y + 3.5}
                  fill={STUDIO.textMuted}
                  fontSize="10"
                  textAnchor="end"
                >
                  {g.lbl}
                </SvgText>
              </G>
            ))}

            {/* Active vertical crosshair */}
            {selectedPt ? (
              <Line
                x1={selectedPt.x}
                y1={pad.t}
                x2={selectedPt.x}
                y2={pad.t + plotH}
                stroke={STUDIO.brandBorder}
                strokeDasharray="2 3"
                strokeWidth={1}
              />
            ) : null}

            <SvgText x={pad.l} y={chartH - 8} fill={STUDIO.textMuted} fontSize="10" textAnchor="start">
              Wk 1
            </SvgText>
            <SvgText
              x={pad.l + plotW / 2}
              y={chartH - 8}
              fill={STUDIO.textMuted}
              fontSize="10"
              textAnchor="middle"
            >
              Wk {Math.ceil(gd.length / 2)}
            </SvgText>
            <SvgText
              x={chartW - pad.r}
              y={chartH - 8}
              fill={STUDIO.textMuted}
              fontSize="10"
              textAnchor="end"
            >
              Wk {gd.length}
            </SvgText>

            {fillD ? <Path d={fillD} fill="url(#atelierAreaFill)" /> : null}
            {lineD ? (
              <Path
                d={lineD}
                stroke={STUDIO.brand}
                strokeWidth={2.5}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : null}

            {pts.map((pt, i) => {
              const isSelected = i === activeIdx;
              return (
                <Circle
                  key={`pt${i}`}
                  cx={pt.x}
                  cy={pt.y}
                  r={isSelected ? 5.5 : 3}
                  fill={isSelected ? STUDIO.cream : STUDIO.brand}
                  stroke={STUDIO.brand}
                  strokeWidth={isSelected ? 2.5 : 0}
                  onPress={() => setActiveIdx(i)}
                />
              );
            })}
          </Svg>
        </View>

        {/* Quick week scrubber pills (easy touch targets on mobile!) */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.scrubberRow}
        >
          {gd.map((val, i) => {
            const active = i === activeIdx;
            return (
              <TouchableOpacity
                key={`wk-${i}`}
                onPress={() => setActiveIdx(i)}
                style={[s.scrubPill, active && s.scrubPillActive]}
                activeOpacity={0.8}
              >
                <Text style={[s.scrubTxt, STUDIO.tabular, active && s.scrubTxtActive]}>
                  W{i + 1} · {val.toFixed(1)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </Card>

      <View style={s.sectionHeaderRow}>
        <SectionLabel>Baseline vs. Projected</SectionLabel>
        <Text style={s.sectionHint}>Highest upside first</Text>
      </View>

      <Card padded={false} style={s.tableCard}>
        {diffs.map((d, i) => (
          <View key={d.label} style={[s.tableRow, i < diffs.length - 1 && s.tableRowBorder]}>
            <View style={s.tableTopLine}>
              <Text style={s.tableLabel}>{d.label}</Text>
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
            <ProgressBar
              percent={d.future * 10}
              markerPercent={d.present * 10}
              color={STUDIO.positive}
              height={5}
            />
          </View>
        ))}
      </Card>

      {improvementMetric ? (
        <Card variant="copper" style={s.insightCard}>
          <View style={s.insightHeader}>
            <Ionicons name="ribbon-outline" size={16} color={STUDIO.brandBright} />
            <SectionLabel style={{ color: STUDIO.brandBright }}>Latest Milestone Insight</SectionLabel>
          </View>
          <Text style={s.insightText}>{improvementMetric}</Text>
        </Card>
      ) : null}

      <View style={[s.footerActions, isTiny && s.footerStack]}>
        <StudioButton
          label="Back"
          variant="secondary"
          icon="arrow-back"
          iconPosition="left"
          onPress={onBack}
          fullWidth={isTiny}
        />
        <StudioButton
          label="Continue to Dashboard →"
          variant="copper"
          onPress={onDashboard}
          style={isTiny ? { width: '100%' } : { minWidth: 230 }}
        />
      </View>
    </View>
  );
};

// ─── Quick In-Page Scanner ────────────────────────────────────────────────────
const QuickScanEmptyState = ({ onAnalyzePhotos, onGoSurvey, isDesktop, isTiny }) => {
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
      <EditorialBanner
        source={SCAN_HERO}
        eyebrow="THREE-ANGLE SCAN"
        title="Analyze Your Hair"
        subtitle="Upload three clear studio-lit angles to compute your personal baseline report and 12-week roadmap."
        compact={isTiny}
        rightSlot={
          <View style={s.bannerScoreChip}>
            <Text style={s.bannerChipLabel}>READY</Text>
            <Text style={[s.bannerChipValue, STUDIO.tabular]}>{count}/3</Text>
          </View>
        }
      />

      <View style={[s.scanGrid, isDesktop ? s.row : s.col]}>
        {slots.map((slot) => {
          const uri = photos[slot.key];
          return (
            <TouchableOpacity
              key={slot.key}
              style={[
                s.scanSlot,
                uri && s.scanSlotReady,
                isDesktop && { flex: 1, flexDirection: 'column', alignItems: 'flex-start' },
              ]}
              onPress={() => pickPhoto(slot.key)}
              activeOpacity={0.85}
            >
              <View style={[s.scanPreview, isDesktop && s.scanPreviewWide]}>
                {uri ? (
                  <Image source={{ uri }} style={s.scanThumb} resizeMode="cover" />
                ) : (
                  <Ionicons name={slot.icon} size={24} color={STUDIO.brandBright} />
                )}
              </View>
              <View style={[s.scanMeta, isDesktop && { width: '100%', flex: 0 }]}>
                <Text style={s.scanTitle}>{slot.title}</Text>
                <Text style={s.scanSub}>{uri ? 'Ready for analysis' : slot.sub}</Text>
              </View>
              <View style={[s.scanActionPill, uri && s.scanActionPillReady]}>
                <Text style={[s.scanActionTxt, uri && { color: '#18130E' }]}>
                  {uri ? 'Change' : 'Upload'}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      <Card variant="inset" style={s.scanTipsCard}>
        <View style={s.scanTipsRow}>
          <Ionicons name="sunny-outline" size={16} color={STUDIO.brandBright} />
          <Text style={s.scanTipsText}>
            Use even overhead light with dry hair, holding the camera roughly 30 cm away.
          </Text>
        </View>
        <View style={s.scanTipsRow}>
          <Ionicons name="shield-checkmark-outline" size={16} color={STUDIO.positive} />
          <Text style={s.scanTipsText}>
            Private on-device scoring powered by HairMaxxing-LocalNet-v1.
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
          variant="copper"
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
          fullWidth
        />
      </View>
    </View>
  );
};

// ─── Main Screen ─────────────────────────────────────────────────────────────
export default function HairRatingsScreen() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= STUDIO.layout.desktopBreakpoint;
  const isTiny = width < STUDIO.layout.compactBreakpoint;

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
    Animated.timing(fadeAnim, { toValue: 0, duration: 100, useNativeDriver: true }).start(() => {
      setPage(target);
      Animated.timing(fadeAnim, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    });
  };

  const tabs = ['Overview', 'Projected', 'Trajectory'];

  return (
    <AppShell activeTab="analysis">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          s.scrollOuter,
          isTiny && s.scrollOuterTiny,
          isDesktop && s.scrollOuterDesktop,
        ]}
      >
        <View style={s.container}>
          {isLoading ? (
            <LoadingState label="Analyzing hair profile…" />
          ) : error === 'NO_ANALYSIS_YET' ? (
            <QuickScanEmptyState
              onAnalyzePhotos={runAnalysisFromUris}
              onGoSurvey={() => router.replace('/SurveyNameAge')}
              isDesktop={isDesktop}
              isTiny={isTiny}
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
                <View style={{ minWidth: 140 }}>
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
                        <Text
                          style={[
                            s.tabTxt,
                            isTiny && { fontSize: 11.5 },
                            active && s.tabTxtActive,
                          ]}
                          numberOfLines={1}
                        >
                          {label}
                        </Text>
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
                    isTiny={isTiny}
                  />
                ) : null}
                {page === 1 ? (
                  <FutureView
                    data={analysisData}
                    onNext={() => navigateTo(2)}
                    onBack={() => navigateTo(0)}
                    isDesktop={isDesktop}
                    isTiny={isTiny}
                  />
                ) : null}
                {page === 2 ? (
                  <TrajectoryView
                    data={analysisData}
                    onBack={() => navigateTo(1)}
                    onDashboard={() => router.push('/Dashboard')}
                    improvementMetric={improvementMetric}
                    isTiny={isTiny}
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
  scrollOuterTiny: {
    paddingHorizontal: 12,
    paddingTop: 14,
  },
  scrollOuterDesktop: {
    paddingHorizontal: 36,
    paddingTop: 28,
    paddingBottom: 60,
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
    gap: 12,
    paddingBottom: 16,
    marginBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: STUDIO.borderSubtle,
  },
  chromeTitle: {
    color: STUDIO.text,
    fontFamily: FONTS.serif,
    fontSize: 26,
    fontWeight: '500',
    letterSpacing: -0.4,
    marginTop: 2,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: STUDIO.surface,
    borderWidth: 1,
    borderColor: STUDIO.border,
    borderRadius: STUDIO.radius.pill,
    padding: 3,
    gap: 2,
    maxWidth: '100%',
  },
  tabBtn: {
    minHeight: 36,
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: STUDIO.radius.pill,
    ...STUDIO.webPointer,
  },
  tabBtnActive: {
    backgroundColor: STUDIO.cream,
  },
  tabTxt: {
    color: STUDIO.textSecondary,
    fontSize: 12.5,
    fontWeight: '600',
  },
  tabTxtActive: {
    color: STUDIO.inkOnCream,
    fontWeight: '700',
  },

  pageBody: {
    gap: 18,
  },
  headerInline: {
    gap: 8,
  },
  serifPageTitle: {
    color: STUDIO.text,
    fontFamily: FONTS.serif,
    fontSize: 32,
    fontWeight: '500',
    letterSpacing: -0.6,
    lineHeight: 38,
  },
  pageSub: {
    color: STUDIO.textSecondary,
    fontSize: 13.5,
    lineHeight: 20,
    maxWidth: 640,
  },

  bannerScoreChip: {
    backgroundColor: 'rgba(20, 18, 16, 0.78)',
    borderWidth: 1,
    borderColor: STUDIO.brandBorder,
    borderRadius: STUDIO.radius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: 'center',
    minWidth: 78,
  },
  bannerChipLabel: {
    color: STUDIO.brandBright,
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  bannerChipValue: {
    color: STUDIO.text,
    fontFamily: FONTS.serif,
    fontSize: 28,
    fontWeight: '600',
    lineHeight: 32,
  },

  row: { flexDirection: 'row' },
  col: { flexDirection: 'column' },
  heroGrid: { gap: 14 },
  heroCard: { padding: 20 },
  heroInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
  },
  heroScoreRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  heroScoreCream: {
    color: STUDIO.inkOnCream,
    fontFamily: FONTS.serif,
    fontSize: 44,
    fontWeight: '600',
    letterSpacing: -1.2,
    lineHeight: 48,
  },
  heroOutOfCream: {
    color: STUDIO.mutedOnCream,
    fontSize: 15,
    fontWeight: '600',
  },
  heroMetaCream: {
    color: STUDIO.mutedOnCream,
    fontSize: 12.5,
    marginTop: 6,
    lineHeight: 18,
  },
  ringTextCream: {
    color: STUDIO.inkOnCream,
    fontSize: 13.5,
    fontWeight: '700',
  },
  heroScore: {
    color: STUDIO.text,
    fontFamily: FONTS.serif,
    fontSize: 44,
    fontWeight: '600',
    letterSpacing: -1.2,
    lineHeight: 48,
  },
  heroOutOf: {
    color: STUDIO.textMuted,
    fontSize: 15,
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
    fontSize: 13.5,
    fontWeight: '700',
  },

  visualSplit: {
    gap: 16,
    alignItems: 'stretch',
  },
  radarCard: {
    padding: 20,
    gap: 10,
  },
  cardHeadingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  cardSerifTitle: {
    color: STUDIO.text,
    fontFamily: FONTS.serif,
    fontSize: 21,
    fontWeight: '500',
    marginTop: 2,
  },
  summaryStack: {
    gap: 12,
  },

  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  sectionHint: {
    color: STUDIO.textMuted,
    fontSize: 11.5,
    fontWeight: '500',
  },

  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  metricCard: {
    padding: 15,
  },
  metricTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  metricLabel: {
    color: STUDIO.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
    minWidth: 0,
  },
  toneDotWrap: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: STUDIO.radius.pill,
  },
  toneLabel: {
    fontSize: 10,
    fontWeight: '700',
  },
  metricScoreRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3,
    marginBottom: 10,
  },
  metricScore: {
    color: STUDIO.text,
    fontFamily: FONTS.serif,
    fontSize: 28,
    fontWeight: '600',
    letterSpacing: -0.6,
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
    borderRadius: STUDIO.radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  deltaTagTxt: {
    color: STUDIO.positive,
    fontSize: 10.5,
    fontWeight: '700',
  },

  chartCard: {
    padding: 18,
    gap: 12,
    overflow: 'hidden',
  },
  chartHeaderRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  chartKpi: {
    color: STUDIO.text,
    fontFamily: FONTS.serif,
    fontSize: 26,
    fontWeight: '600',
    marginTop: 2,
  },
  chartKpiSub: {
    color: STUDIO.textMuted,
    fontFamily: FONTS.sans,
    fontSize: 13,
    fontWeight: '500',
  },
  scrubberRow: {
    gap: 8,
    paddingTop: 4,
  },
  scrubPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: STUDIO.radius.pill,
    backgroundColor: STUDIO.surfaceInset,
    borderWidth: 1,
    borderColor: STUDIO.border,
    ...STUDIO.webPointer,
  },
  scrubPillActive: {
    backgroundColor: STUDIO.cream,
    borderColor: STUDIO.cream,
  },
  scrubTxt: {
    color: STUDIO.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  scrubTxtActive: {
    color: STUDIO.inkOnCream,
    fontWeight: '700',
  },

  tableCard: {
    overflow: 'hidden',
  },
  tableRow: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 10,
  },
  tableRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: STUDIO.borderSubtle,
  },
  tableTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  tableLabel: {
    color: STUDIO.text,
    fontSize: 13.5,
    fontWeight: '600',
  },
  tableRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  tableOld: {
    color: STUDIO.textMuted,
    fontSize: 12.5,
    fontWeight: '500',
  },
  tableNew: {
    color: STUDIO.text,
    fontSize: 13.5,
    fontWeight: '700',
  },

  insightCard: {
    gap: 8,
  },
  insightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  insightText: {
    color: STUDIO.text,
    fontSize: 14,
    lineHeight: 21,
  },

  footerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 12,
    paddingTop: 6,
  },
  footerStack: {
    flexDirection: 'column-reverse',
    alignItems: 'stretch',
  },

  // Quick Scan empty state
  scanGrid: {
    gap: 12,
  },
  scanSlot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: STUDIO.surface,
    borderWidth: 1,
    borderColor: STUDIO.border,
    borderRadius: STUDIO.radius.lg,
    padding: 15,
    minHeight: 76,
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
  scanPreviewWide: {
    width: '100%',
    height: 112,
  },
  scanThumb: {
    width: '100%',
    height: '100%',
  },
  scanMeta: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  scanTitle: {
    color: STUDIO.text,
    fontSize: 14.5,
    fontWeight: '600',
  },
  scanSub: {
    color: STUDIO.textSecondary,
    fontSize: 12,
  },
  scanActionPill: {
    minHeight: 34,
    justifyContent: 'center',
    backgroundColor: STUDIO.surfaceElevated,
    borderWidth: 1,
    borderColor: STUDIO.borderStrong,
    paddingHorizontal: 13,
    borderRadius: STUDIO.radius.pill,
  },
  scanActionPillReady: {
    backgroundColor: STUDIO.brand,
    borderColor: STUDIO.brand,
  },
  scanActionTxt: {
    color: STUDIO.text,
    fontSize: 12,
    fontWeight: '700',
  },
  scanTipsCard: {
    gap: 10,
    padding: 16,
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
    maxWidth: 440,
    width: '100%',
    alignSelf: 'center',
    marginTop: 4,
  },
});
