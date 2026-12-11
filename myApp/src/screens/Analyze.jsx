import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  Animated,
  SafeAreaView,
  Dimensions,
  Image,
  ScrollView,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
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
import { COLORS } from '../theme/colors';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const { width: SCREEN_WIDTH } = Dimensions.get('window');

const CACHE_KEY = 'hairAnalysisData';
const METRIC_KEYS = ['Hairline', 'Density', 'Scalp Health', 'Thickness', 'Shed Control', 'DHT Blocking'];

const scoreColor = (s) => (s >= 7.0 ? COLORS.primary : s >= 5.5 ? '#38BDF8' : '#F59E0B');

const createSmoothLine = (pts) => {
  if (pts.length < 2) return '';
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  const t = 0.3;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = Math.min(pts.length - 1, i + 2);
    const p3Pt = pts[p3];
    d +=
      ` C ${(p1.x + (p2.x - p0.x) * t).toFixed(1)} ${(p1.y + (p2.y - p0.y) * t).toFixed(1)},` +
      ` ${(p2.x - (p3Pt.x - p1.x) * t).toFixed(1)} ${(p2.y - (p3Pt.y - p1.y) * t).toFixed(1)},` +
      ` ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
};

const createFillPath = (pts, bottomY) => {
  const line = createSmoothLine(pts);
  return `${line} L ${pts[pts.length - 1].x.toFixed(1)} ${bottomY} L ${pts[0].x.toFixed(1)} ${bottomY} Z`;
};

const AnimEntry = ({ children, delay = 0, style }) => {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(14)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 420, delay, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: 0, duration: 420, delay, useNativeDriver: true }),
    ]).start();
  }, [delay, opacity, translateY]);
  return (
    <Animated.View style={[{ opacity, transform: [{ translateY }] }, style]}>
      {children}
    </Animated.View>
  );
};

const HeroCard = ({ label, score, delay, subtitle, accent = COLORS.primary }) => (
  <AnimEntry delay={delay} style={{ flex: 1 }}>
    <View style={s.heroCard}>
      <Text style={s.heroCardLabel}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
        <Text style={s.heroCardScore}>{score.toFixed(1)}</Text>
        <Text style={s.heroCardOutOf}>/10</Text>
      </View>
      {subtitle ? <Text style={s.heroCardSub}>from {subtitle}</Text> : null}
      <View style={s.heroTrack}>
        <View style={[s.heroCardBar, { width: `${Math.min(score * 10, 100)}%`, backgroundColor: accent }]} />
      </View>
    </View>
  </AnimEntry>
);

const MetricCard = ({ label, score, delay, delta }) => {
  const c = scoreColor(score);
  return (
    <AnimEntry delay={delay} style={{ width: (SCREEN_WIDTH - 60) / 2 }}>
      <View style={s.metricCard}>
        <View style={s.metricHeader}>
          <Text style={s.metricLabel} numberOfLines={1}>{label}</Text>
          {delta !== undefined && delta !== null ? (
            <View style={s.metricDeltaChip}>
              <Text style={s.metricDeltaTxt}>+{delta.toFixed(1)}</Text>
            </View>
          ) : null}
        </View>
        <Text style={[s.metricScore, { color: c }]}>{score.toFixed(1)}</Text>
        <View style={s.metricBar}>
          <View style={[s.metricBarFill, { width: `${Math.min(score * 10, 100)}%`, backgroundColor: c }]} />
        </View>
      </View>
    </AnimEntry>
  );
};

const DiffItem = ({ label, present, future, delta, delay }) => (
  <AnimEntry delay={delay}>
    <View style={s.diffCard}>
      <View style={s.diffRow}>
        <Text style={s.diffLabel}>{label}</Text>
        <View style={s.diffScoresWrap}>
          <Text style={s.diffPresent}>{present.toFixed(1)}</Text>
          <Ionicons name="arrow-forward" size={13} color="#555" />
          <Text style={[s.diffFuture, { color: scoreColor(future) }]}>{future.toFixed(1)}</Text>
          <View style={s.diffBadge}>
            <Text style={s.diffBadgeTxt}>+{delta.toFixed(1)}</Text>
          </View>
        </View>
      </View>
      <View style={s.diffBarBg}>
        <View style={[s.diffBarFill, { width: `${Math.min(future * 10, 100)}%` }]} />
        <View style={[s.diffBarMarker, { left: `${Math.min(present * 10, 100)}%` }]} />
      </View>
    </View>
  </AnimEntry>
);

// ─── Page 1: Present Analysis ────────────────────────────────────────────────
const Page1 = ({ data, onNext }) => {
  const p = data.present;
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.pageScroll}>
      <AnimEntry delay={40}>
        <View style={s.avatarWrap}>
          <View style={s.avatarRing} />
          <Image source={require('../assets/avatar-user.png')} style={s.avatarImg} />
        </View>
      </AnimEntry>

      <AnimEntry delay={90}>
        <View style={s.pageBadge}>
          <View style={s.pageBadgeDot} />
          <Text style={s.pageBadgeText}>PRESENT ANALYSIS</Text>
        </View>
      </AnimEntry>

      <AnimEntry delay={120}>
        <Text style={s.pageHeadline}>Baseline Hair Profile</Text>
        <Text style={s.pageSubhead}>Evaluated from your front, side, and crown views.</Text>
      </AnimEntry>

      <View style={s.heroRow}>
        <HeroCard label="OVERALL HAIR" score={p['Overall Hair']} delay={180} />
        <HeroCard label="MAXXING POTENTIAL" score={p['Maxxing Potential']} delay={240} accent="#FFFFFF" />
      </View>

      <View style={s.separator} />

      <View style={s.metricsGrid}>
        {METRIC_KEYS.map((k, i) => (
          <MetricCard key={k} label={k.toUpperCase()} score={p[k]} delay={280 + i * 50} />
        ))}
      </View>

      <AnimEntry delay={620}>
        <TouchableOpacity style={s.primaryBtn} activeOpacity={0.88} onPress={onNext}>
          <Text style={s.primaryBtnText}>Next</Text>
          <Ionicons name="arrow-forward" size={18} color="#000" />
        </TouchableOpacity>
      </AnimEntry>
    </ScrollView>
  );
};

// ─── Page 2: Future Potential ────────────────────────────────────────────────
const Page2 = ({ data, onNext, onBack }) => {
  const f = data.future;
  const p = data.present;
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.pageScroll}>
      <AnimEntry delay={0}>
        <TouchableOpacity onPress={onBack} hitSlop={12} style={s.backRow}>
          <Ionicons name="arrow-back" size={16} color={COLORS.primary} />
          <Text style={s.backBtn}>Back</Text>
        </TouchableOpacity>
      </AnimEntry>

      <AnimEntry delay={50}>
        <View style={s.avatarWrap}>
          <View style={s.avatarRing} />
          <Image source={require('../assets/avatar-user.png')} style={s.avatarImg} />
        </View>
      </AnimEntry>

      <AnimEntry delay={100}>
        <View style={[s.pageBadge, s.pageBadgeAlt]}>
          <View style={s.pageBadgeDot} />
          <Text style={s.pageBadgeText}>FUTURE POTENTIAL</Text>
        </View>
      </AnimEntry>

      <AnimEntry delay={130}>
        <Text style={s.pageHeadline}>Projected Peak</Text>
        <Text style={s.pageSubhead}>Estimated 12-week outcome with full protocol adherence.</Text>
      </AnimEntry>

      <View style={s.heroRow}>
        <HeroCard
          label="OVERALL HAIR"
          score={f['Overall Hair']}
          delay={180}
          subtitle={p['Overall Hair'].toFixed(1)}
        />
        <HeroCard
          label="MAXXING POTENTIAL"
          score={f['Maxxing Potential']}
          delay={240}
          subtitle={p['Maxxing Potential'].toFixed(1)}
          accent="#FFFFFF"
        />
      </View>

      <View style={s.separator} />

      <View style={s.metricsGrid}>
        {METRIC_KEYS.map((k, i) => (
          <MetricCard
            key={k}
            label={k.toUpperCase()}
            score={f[k]}
            delay={280 + i * 50}
            delta={f[k] - p[k]}
          />
        ))}
      </View>

      <AnimEntry delay={620}>
        <TouchableOpacity style={s.primaryBtn} activeOpacity={0.88} onPress={onNext}>
          <Text style={s.primaryBtnText}>Next</Text>
          <Ionicons name="arrow-forward" size={18} color="#000" />
        </TouchableOpacity>
      </AnimEntry>
    </ScrollView>
  );
};

// ─── Page 3: 12-Week Trajectory + Score Breakdown ────────────────────────────
const Page3 = ({ data, onBack, onDashboard, improvementMetric }) => {
  const gd = data.graph;
  const p = data.present;
  const f = data.future;

  const lineAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(lineAnim, {
      toValue: 1,
      duration: 1400,
      delay: 250,
      useNativeDriver: true,
    }).start();
  }, [lineAnim]);

  const cW = SCREEN_WIDTH - 64;
  const cH = 220;
  const pad = { l: 36, r: 10, t: 14, b: 28 };
  const w = cW - pad.l - pad.r;
  const h = cH - pad.t - pad.b;

  const rawMin = Math.min(...gd);
  const rawMax = Math.max(...gd);
  const yMin = Math.max(0, Math.floor(rawMin * 2) / 2 - 0.5);
  const yMax = Math.min(10, Math.ceil(rawMax * 2) / 2 + 0.5);
  const yR = yMax - yMin || 1;

  const yStep = (yMax - yMin) / 4;
  const yGrid = Array.from({ length: 5 }, (_, i) => {
    const v = yMin + i * yStep;
    return { y: pad.t + (1 - (v - yMin) / yR) * h, lbl: v.toFixed(1) };
  });

  const pts = gd.map((v, i) => ({
    x: pad.l + (i / Math.max(gd.length - 1, 1)) * w,
    y: pad.t + (1 - (v - yMin) / yR) * h,
  }));

  const lineD = createSmoothLine(pts);
  const fillD = createFillPath(pts, pad.t + h);

  const diffs = METRIC_KEYS.map((k) => ({
    label: k.toUpperCase(),
    present: p[k],
    future: f[k],
    delta: f[k] - p[k],
  })).sort((a, b) => b.delta - a.delta);

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.pageScroll}>
      <AnimEntry delay={0}>
        <TouchableOpacity onPress={onBack} hitSlop={12} style={s.backRow}>
          <Ionicons name="arrow-back" size={16} color={COLORS.primary} />
          <Text style={s.backBtn}>Back</Text>
        </TouchableOpacity>
      </AnimEntry>

      <AnimEntry delay={50}>
        <Text style={s.pageHeadline}>Growth Trajectory</Text>
        <Text style={s.pageSubhead}>Your 12-week projected hair score progression.</Text>
      </AnimEntry>

      <AnimEntry delay={120}>
        <View style={s.graphCard}>
          <Text style={s.graphCardTitle}>12-WEEK PROJECTION</Text>
          <Svg width={cW} height={cH}>
            <Defs>
              <SvgLinearGradient id="lgLine" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0%" stopColor="#16A34A" />
                <Stop offset="100%" stopColor={COLORS.primary} />
              </SvgLinearGradient>
              <SvgLinearGradient id="lgFill" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor={COLORS.primary} stopOpacity="0.28" />
                <Stop offset="100%" stopColor={COLORS.primary} stopOpacity="0.01" />
              </SvgLinearGradient>
            </Defs>

            {yGrid.map((g, i) => (
              <G key={`y${i}`}>
                <Line x1={pad.l} y1={g.y} x2={cW - pad.r} y2={g.y} stroke="rgba(255,255,255,0.06)" strokeWidth={1} />
                <SvgText x={pad.l - 6} y={g.y + 3.5} fill="#6B7280" fontSize="9" textAnchor="end">
                  {g.lbl}
                </SvgText>
              </G>
            ))}

            <Path d={fillD} fill="url(#lgFill)" />
            <AnimatedPath
              d={lineD}
              stroke="url(#lgLine)"
              strokeWidth={2.5}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {pts.map((pt, i) => (
              <Circle
                key={`pt${i}`}
                cx={pt.x}
                cy={pt.y}
                r={i === 0 || i === pts.length - 1 ? 4.5 : 2.5}
                fill={i === pts.length - 1 ? COLORS.primary : '#FFFFFF'}
              />
            ))}
          </Svg>
        </View>
      </AnimEntry>

      <AnimEntry delay={220}>
        <View style={s.insightCard}>
          <Text style={s.insightTitle}>Steady Upward Trend</Text>
          <Text style={s.insightBody}>
            Projected score improves from {gd[0].toFixed(1)} to {gd[gd.length - 1].toFixed(1)} over 12 weeks with daily consistency.
          </Text>
        </View>
      </AnimEntry>

      <View style={s.separator} />

      <AnimEntry delay={280}>
        <Text style={s.diffSectionTitle}>SCORE DIFFERENCES</Text>
      </AnimEntry>

      <View style={s.diffList}>
        {diffs.map((d, i) => (
          <DiffItem key={d.label} {...d} delay={320 + i * 45} />
        ))}
      </View>

      {improvementMetric ? (
        <AnimEntry delay={620}>
          <View style={s.improvementCard}>
            <Text style={s.improvementLabel}>MILESTONE INSIGHT</Text>
            <Text style={s.improvementText}>{improvementMetric}</Text>
          </View>
        </AnimEntry>
      ) : null}

      <AnimEntry delay={680}>
        <TouchableOpacity style={s.primaryBtn} activeOpacity={0.88} onPress={onDashboard}>
          <Text style={s.primaryBtnText}>Continue to Dashboard →</Text>
        </TouchableOpacity>
      </AnimEntry>
    </ScrollView>
  );
};

// ─── Quick In-Page Scanner (shown when user enters /Analyze without photos yet) ─
const QuickScanEmptyState = ({ onAnalyzePhotos, onGoSurvey }) => {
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
    <ScrollView contentContainerStyle={s.pageScroll} showsVerticalScrollIndicator={false}>
      <View style={s.pageBadge}>
        <View style={s.pageBadgeDot} />
        <Text style={s.pageBadgeText}>HAIR SCAN</Text>
      </View>
      <Text style={s.pageHeadline}>Analyze Your Hair</Text>
      <Text style={s.pageSubhead}>
        Upload 3 clear angles to generate your baseline report and 12-week growth roadmap.
      </Text>

      <View style={{ gap: 12, marginTop: 24 }}>
        {slots.map((slot) => {
          const uri = photos[slot.key];
          return (
            <TouchableOpacity
              key={slot.key}
              style={[s.scanCard, uri && s.scanCardDone]}
              onPress={() => pickPhoto(slot.key)}
              activeOpacity={0.85}
            >
              <View style={s.scanIconCircle}>
                {uri ? (
                  <Image source={{ uri }} style={s.scanThumb} />
                ) : (
                  <Ionicons name={slot.icon} size={22} color={COLORS.primary} />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.scanTitle}>{slot.title}</Text>
                <Text style={s.scanSub}>{uri ? 'Photo ready' : slot.sub}</Text>
              </View>
              <View style={[s.scanPill, uri && s.scanPillDone]}>
                <Text style={[s.scanPillTxt, uri && { color: '#000' }]}>
                  {uri ? 'Change' : 'Upload'}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      <TouchableOpacity
        style={[s.primaryBtn, (count < 3 || submitting) && s.primaryBtnDisabled]}
        disabled={count < 3 || submitting}
        onPress={handleRun}
        activeOpacity={0.88}
      >
        {submitting ? (
          <ActivityIndicator color="#000" size="small" />
        ) : (
          <Text style={s.primaryBtnText}>
            {count < 3 ? `Upload ${3 - count} more photo${3 - count === 1 ? '' : 's'}` : 'Run Hair Analysis'}
          </Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity style={s.secondaryLinkBtn} onPress={onGoSurvey}>
        <Text style={s.secondaryLinkTxt}>Or complete onboarding profile first</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

// ─── Main Screen ─────────────────────────────────────────────────────────────
export default function HairRatingsScreen() {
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

      // If user just came from SurveyPhotos -> AuthScreen with 3 captured photos, analyze automatically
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
    Animated.timing(fadeAnim, { toValue: 0, duration: 150, useNativeDriver: true }).start(() => {
      setPage(target);
      Animated.timing(fadeAnim, { toValue: 1, duration: 220, useNativeDriver: true }).start();
    });
  };

  if (isLoading) {
    return (
      <SafeAreaView style={s.root}>
        <LinearGradient colors={['#000000', '#050505', '#0a0a0a']} style={StyleSheet.absoluteFill} />
        <StatusBar barStyle="light-content" backgroundColor="#000" />
        <View style={s.loadingBox}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={s.loadingTxt}>Analyzing hair profile…</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error === 'NO_ANALYSIS_YET') {
    return (
      <SafeAreaView style={s.root}>
        <LinearGradient colors={['#000000', '#050505', '#0a0a0a']} style={StyleSheet.absoluteFill} />
        <StatusBar barStyle="light-content" backgroundColor="#000" />
        <QuickScanEmptyState
          onAnalyzePhotos={runAnalysisFromUris}
          onGoSurvey={() => router.replace('/SurveyNameAge')}
        />
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={s.root}>
        <LinearGradient colors={['#000000', '#050505', '#0a0a0a']} style={StyleSheet.absoluteFill} />
        <StatusBar barStyle="light-content" backgroundColor="#000" />
        <View style={s.loadingBox}>
          <Ionicons name="alert-circle-outline" size={44} color={COLORS.error} />
          <Text style={s.errorTitle}>Couldn&apos;t Load Analysis</Text>
          <Text style={s.errorMsg}>{error}</Text>
          <TouchableOpacity style={s.retryBtn} onPress={loadData}>
            <Text style={s.retryBtnTxt}>Try Again</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (!analysisData) return null;

  const pageLabels = ['PRESENT', 'PROJECTED', 'TRAJECTORY'];

  return (
    <SafeAreaView style={s.root}>
      <LinearGradient colors={['#000000', '#050505', '#0a0a0a']} style={StyleSheet.absoluteFill} />
      <StatusBar barStyle="light-content" backgroundColor="#000" />

      <View style={s.topBar}>
        <Text style={s.topLabel}>{pageLabels[page]}</Text>
        <View style={s.dotRow}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={[s.dot, i === page && s.dotActive]} />
          ))}
        </View>
      </View>

      <Animated.View style={{ flex: 1, opacity: fadeAnim }}>
        {page === 0 && <Page1 data={analysisData} onNext={() => navigateTo(1)} />}
        {page === 1 && (
          <Page2 data={analysisData} onNext={() => navigateTo(2)} onBack={() => navigateTo(0)} />
        )}
        {page === 2 && (
          <Page3
            data={analysisData}
            onBack={() => navigateTo(1)}
            onDashboard={() => router.push('/Dashboard')}
            improvementMetric={improvementMetric}
          />
        )}
      </Animated.View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000000' },

  loadingBox: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 30, gap: 12 },
  loadingTxt: { color: '#E5E7EB', fontSize: 15, fontWeight: '600' },
  errorTitle: { color: '#FFFFFF', fontSize: 20, fontWeight: '800', textAlign: 'center', marginTop: 8 },
  errorMsg: { color: '#8E8E93', fontSize: 14, textAlign: 'center', lineHeight: 20, marginBottom: 16 },
  retryBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingVertical: 14,
    paddingHorizontal: 32,
  },
  retryBtnTxt: { color: '#000000', fontSize: 15, fontWeight: '800' },

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 8,
  },
  topLabel: { color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 2.2 },
  dotRow: { flexDirection: 'row', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.14)' },
  dotActive: { backgroundColor: COLORS.primary, width: 18, borderRadius: 3 },

  pageScroll: {
    paddingHorizontal: 24,
    paddingTop: 18,
    paddingBottom: 110,
  },

  avatarWrap: { alignItems: 'center', marginBottom: 18, position: 'relative' },
  avatarRing: {
    position: 'absolute',
    top: -4,
    left: '50%',
    marginLeft: -48,
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 1.5,
    borderColor: 'rgba(0,200,83,0.35)',
  },
  avatarImg: {
    width: 88,
    height: 88,
    borderRadius: 44,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.12)',
  },

  pageBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'center',
    marginBottom: 14,
    paddingHorizontal: 14,
    paddingVertical: 6,
    backgroundColor: 'rgba(0,200,83,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(0,200,83,0.25)',
    borderRadius: 999,
  },
  pageBadgeAlt: { backgroundColor: 'rgba(0,200,83,0.14)' },
  pageBadgeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.primary },
  pageBadgeText: { color: COLORS.primary, fontSize: 10, fontWeight: '800', letterSpacing: 1.8 },

  pageHeadline: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: -0.8,
    textAlign: 'center',
    marginBottom: 6,
  },
  pageSubhead: {
    color: '#8E8E93',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 24,
  },

  heroRow: { flexDirection: 'row', gap: 12 },
  heroCard: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
  },
  heroCardLabel: {
    color: '#8E8E93',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
    marginBottom: 8,
  },
  heroCardScore: {
    color: '#FFFFFF',
    fontSize: 42,
    fontWeight: '900',
    letterSpacing: -1.5,
  },
  heroCardOutOf: { color: '#6B7280', fontSize: 14, fontWeight: '700' },
  heroCardSub: { color: '#6B7280', fontSize: 12, fontWeight: '500', marginTop: 2 },
  heroTrack: {
    marginTop: 14,
    width: '100%',
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  heroCardBar: { height: 4, borderRadius: 2 },

  separator: { height: 1, backgroundColor: 'rgba(255,255,255,0.07)', marginVertical: 22 },

  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  metricCard: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  metricHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6, gap: 6 },
  metricLabel: { color: '#8E8E93', fontSize: 10, fontWeight: '700', letterSpacing: 1, flex: 1 },
  metricDeltaChip: {
    backgroundColor: 'rgba(0,200,83,0.14)',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  metricDeltaTxt: { color: COLORS.primary, fontSize: 10, fontWeight: '800' },
  metricScore: { fontSize: 34, fontWeight: '900', letterSpacing: -1.2, marginBottom: 10 },
  metricBar: { height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.08)', overflow: 'hidden' },
  metricBarFill: { height: 3, borderRadius: 2 },

  backRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 14 },
  backBtn: { color: COLORS.primary, fontSize: 15, fontWeight: '700' },

  primaryBtn: {
    marginTop: 28,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingVertical: 18,
    paddingHorizontal: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#FFFFFF',
    shadowOpacity: 0.14,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  primaryBtnDisabled: { opacity: 0.45 },
  primaryBtnText: { color: '#000000', fontSize: 16, fontWeight: '800', letterSpacing: 0.3 },

  secondaryLinkBtn: { marginTop: 18, alignItems: 'center', paddingVertical: 10 },
  secondaryLinkTxt: { color: '#8E8E93', fontSize: 14, fontWeight: '600' },

  graphCard: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
    marginBottom: 16,
  },
  graphCardTitle: {
    color: '#8E8E93',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2,
    textAlign: 'center',
    marginBottom: 12,
  },

  insightCard: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  insightTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '700', marginBottom: 6 },
  insightBody: { color: '#8E8E93', fontSize: 13.5, lineHeight: 20 },

  diffSectionTitle: { color: '#8E8E93', fontSize: 11, fontWeight: '700', letterSpacing: 2, marginBottom: 12 },
  diffList: { gap: 10 },
  diffCard: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  diffRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  diffLabel: { color: '#D1D5DB', fontSize: 12, fontWeight: '700', letterSpacing: 0.4 },
  diffScoresWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  diffPresent: { color: '#8E8E93', fontSize: 14, fontWeight: '600' },
  diffFuture: { fontSize: 14, fontWeight: '800' },
  diffBadge: {
    backgroundColor: 'rgba(0,200,83,0.14)',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
    minWidth: 38,
    alignItems: 'center',
  },
  diffBadgeTxt: { color: COLORS.primary, fontSize: 11, fontWeight: '800' },
  diffBarBg: {
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.08)',
    position: 'relative',
  },
  diffBarFill: { height: 4, borderRadius: 2, backgroundColor: COLORS.primary, opacity: 0.4 },
  diffBarMarker: {
    position: 'absolute',
    top: -4,
    width: 2,
    height: 12,
    borderRadius: 1,
    backgroundColor: '#FFFFFF',
    marginLeft: -1,
  },

  improvementCard: {
    backgroundColor: 'rgba(0,200,83,0.08)',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(0,200,83,0.22)',
    marginTop: 14,
  },
  improvementLabel: { color: COLORS.primary, fontSize: 10, fontWeight: '800', letterSpacing: 1.8, marginBottom: 6 },
  improvementText: { color: '#E5E7EB', fontSize: 14, fontWeight: '600', lineHeight: 20 },

  scanCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
  },
  scanCardDone: { borderColor: 'rgba(0,200,83,0.4)', backgroundColor: 'rgba(0,200,83,0.06)' },
  scanIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  scanThumb: { width: '100%', height: '100%' },
  scanTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '700', marginBottom: 2 },
  scanSub: { color: '#8E8E93', fontSize: 12.5 },
  scanPill: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  scanPillDone: { backgroundColor: COLORS.primary },
  scanPillTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
});
