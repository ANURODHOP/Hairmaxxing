import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { useAuth } from '../context/AuthContext';
import { getAnalytics } from '../components/callables';
import { FONTS, STUDIO } from '../theme/tokens';
import AppShell from '../components/AppShell';
import {
  Badge,
  Card,
  EditorialBanner,
  FeedbackState,
  LoadingState,
  ProgressBar,
  RadarProfileChart,
  SectionLabel,
} from '../components/ui/Primitives';

const OUTLOOK_HERO = require('../assets/editorial-outlook.jpg');
const CACHE_KEY = 'analyze_cache_v3';
const METRIC_KEYS = ['Hairline', 'Density', 'Scalp Health', 'Thickness', 'Shed Control', 'DHT Blocking'];
const SHORT_LABELS = {
  Hairline: 'Hairline',
  Density: 'Density',
  'Scalp Health': 'Scalp',
  Thickness: 'Caliber',
  'Shed Control': 'Shed',
  'DHT Blocking': 'DHT',
};

const safeNum = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

export default function PotentialScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width >= STUDIO.layout.desktopBreakpoint;
  const isTiny = width < STUDIO.layout.compactBreakpoint;

  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [radarSize, setRadarSize] = useState(260);
  const { cachedUserData } = useAuth();

  const fetchFromFirebase = useCallback(async (hasCached) => {
    try {
      const res = await getAnalytics();
      if (res.data?.present) {
        const shaped = {
          present: res.data.present,
          future: res.data.future,
          graph: res.data.graph,
        };
        await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(shaped));
        setData({
          present: safeNum(res.data.present['Maxxing Potential'] || res.data.present['Overall Hair']),
          future: safeNum(res.data.future?.['Maxxing Potential'] || res.data.future?.['Overall Hair']),
          rawPresent: res.data.present,
          rawFuture: res.data.future || {},
        });
        setError(null);
      } else if (!hasCached) {
        setError('Complete your baseline hair scan to calculate your projected outlook.');
      }
    } catch {
      if (!hasCached) setError('Could not load outlook data right now.');
    }
  }, []);

  useEffect(() => {
    const loadPotential = async () => {
      try {
        if (cachedUserData?.presentData) {
          setData({
            present: safeNum(
              cachedUserData.presentData['Maxxing Potential'] || cachedUserData.presentData['Overall Hair']
            ),
            future: cachedUserData.futureData
              ? safeNum(
                  cachedUserData.futureData['Maxxing Potential'] ||
                    cachedUserData.futureData['Overall Hair']
                )
              : 0,
            rawPresent: cachedUserData.presentData,
            rawFuture: cachedUserData.futureData || {},
          });
          setIsLoading(false);
          return;
        }

        const cached =
          (await AsyncStorage.getItem(CACHE_KEY)) ||
          (await AsyncStorage.getItem('hairAnalysisData'));
        if (cached) {
          const parsed = JSON.parse(cached);
          setData({
            present: safeNum(parsed.present?.['Maxxing Potential'] || parsed.present?.['Overall Hair']),
            future: safeNum(parsed.future?.['Maxxing Potential'] || parsed.future?.['Overall Hair']),
            rawPresent: parsed.present || {},
            rawFuture: parsed.future || {},
          });
          setIsLoading(false);
          fetchFromFirebase(true);
          return;
        }

        await fetchFromFirebase(false);
      } catch (e) {
        console.warn('Potential fetch err', e);
        setError('Could not load your potential outlook.');
      } finally {
        setIsLoading(false);
      }
    };

    loadPotential();
  }, [cachedUserData, fetchFromFirebase]);

  const netGain = data ? Math.max(0, data.future - data.present) : 0;
  const radarData = data
    ? METRIC_KEYS.map((k) => ({
        label: k,
        shortLabel: SHORT_LABELS[k] || k,
        present: safeNum(data.rawPresent?.[k]),
        future: safeNum(data.rawFuture?.[k]),
      }))
    : [];

  return (
    <AppShell activeTab="potential">
      {isLoading ? (
        <LoadingState label="Calculating outlook…" />
      ) : error && !data ? (
        <FeedbackState
          icon="analytics-outline"
          title="No Assessment Yet"
          message={error}
          actionLabel="Go to Hair Analysis"
          onAction={() => router.push('/Analyze')}
        />
      ) : data ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollOuter,
            isTiny && styles.scrollOuterTiny,
            isDesktop && styles.scrollOuterDesktop,
          ]}
        >
          <View style={styles.container}>
            <EditorialBanner
              source={OUTLOOK_HERO}
              eyebrow="12-WEEK PROJECTION"
              title="Projected Outlook"
              subtitle="Where your hair stands today compared against the ceiling achievable through consistent protocol care."
              compact={isTiny}
              rightSlot={
                <View style={styles.upsidePill}>
                  <Text style={styles.upsideEyebrow}>UPSIDE</Text>
                  <Text style={[styles.upsideVal, STUDIO.tabular]}>+{netGain.toFixed(1)}</Text>
                </View>
              }
            />

            {/* 3-Column Comparison Strip */}
            <View style={[styles.summaryGrid, isDesktop ? styles.row : styles.col]}>
              <Card style={[styles.summaryCard, isDesktop && { flex: 1 }]}>
                <SectionLabel>STARTING POTENTIAL</SectionLabel>
                <View style={styles.scoreRow}>
                  <Text style={[styles.scoreVal, STUDIO.tabular]}>{data.present.toFixed(1)}</Text>
                  <Text style={styles.scoreTotal}>/10</Text>
                </View>
                <Text style={styles.cardNote}>Baseline score recorded before starting.</Text>
              </Card>

              <Card variant="copper" style={[styles.summaryCard, isDesktop && { flex: 0.9 }]}>
                <SectionLabel style={{ color: STUDIO.brandBright }}>Estimated Gain</SectionLabel>
                <View style={styles.scoreRow}>
                  <Text style={[styles.gainVal, STUDIO.tabular]}>+{netGain.toFixed(1)}</Text>
                  <Text style={styles.scoreTotal}>pts</Text>
                </View>
                <Badge label="12-Week Horizon" tone="positive" icon="trending-up-outline" />
              </Card>

              <Card variant="cream" style={[styles.summaryCard, isDesktop && { flex: 1 }]}>
                <SectionLabel onCream>Projected Peak</SectionLabel>
                <View style={styles.scoreRow}>
                  <Text style={[styles.scoreValCream, STUDIO.tabular]}>{data.future.toFixed(1)}</Text>
                  <Text style={styles.scoreTotalCream}>/10</Text>
                </View>
                <Text style={styles.cardNoteCream}>Target with steady protocol adherence.</Text>
              </Card>
            </View>

            {/* Visual Split: Indicator Breakdown + Radar Comparison */}
            <View style={[styles.split, isDesktop ? styles.row : styles.col]}>
              <Card padded={false} style={[styles.tableCard, isDesktop && { flex: 1.15 }]}>
                <View style={styles.tableHeader}>
                  <View>
                    <SectionLabel>Indicator Breakdown</SectionLabel>
                    <Text style={styles.tableHeading}>Baseline vs. Target</Text>
                  </View>
                  <Text style={styles.sectionHint}>Marker = today</Text>
                </View>
                {METRIC_KEYS.map((key, idx) => {
                  const p = safeNum(data.rawPresent?.[key]);
                  const f = safeNum(data.rawFuture?.[key]);
                  const diff = Math.max(0, f - p);

                  return (
                    <View
                      key={key}
                      style={[
                        styles.tableRow,
                        idx < METRIC_KEYS.length - 1 && styles.tableBorder,
                      ]}
                    >
                      <View style={styles.tableTop}>
                        <Text style={styles.metricName}>{key}</Text>
                        <View style={styles.valuesCol}>
                          <Text style={[styles.oldVal, STUDIO.tabular]}>{p.toFixed(1)}</Text>
                          <Ionicons name="arrow-forward" size={12} color={STUDIO.textMuted} />
                          <Text style={[styles.newVal, STUDIO.tabular]}>{f.toFixed(1)}</Text>
                          <View style={styles.deltaPill}>
                            <Text style={[styles.deltaTxt, STUDIO.tabular]}>
                              +{diff.toFixed(1)}
                            </Text>
                          </View>
                        </View>
                      </View>
                      <ProgressBar
                        percent={f * 10}
                        markerPercent={p * 10}
                        color={STUDIO.positive}
                        height={5}
                      />
                    </View>
                  );
                })}
              </Card>

              <Card style={[styles.radarCard, isDesktop && { flex: 0.85 }]}>
                <SectionLabel>Profile Expansion</SectionLabel>
                <Text style={styles.tableHeading}>Target Envelope</Text>
                <View
                  style={{ width: '100%', alignItems: 'center', marginTop: 8 }}
                  onLayout={(e) => {
                    const w = e.nativeEvent.layout.width;
                    if (w > 0) setRadarSize(Math.min(w, 310));
                  }}
                >
                  <RadarProfileChart data={radarData} size={radarSize} showFuture />
                </View>
              </Card>
            </View>
          </View>
        </ScrollView>
      ) : null}
    </AppShell>
  );
}

const styles = StyleSheet.create({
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
    gap: 18,
  },

  upsidePill: {
    backgroundColor: 'rgba(20, 18, 16, 0.80)',
    borderWidth: 1,
    borderColor: STUDIO.positiveBorder,
    borderRadius: STUDIO.radius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: 'center',
  },
  upsideEyebrow: {
    color: STUDIO.positive,
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  upsideVal: {
    color: STUDIO.text,
    fontFamily: FONTS.serif,
    fontSize: 28,
    fontWeight: '600',
    lineHeight: 32,
  },

  row: { flexDirection: 'row' },
  col: { flexDirection: 'column' },
  summaryGrid: { gap: 14 },
  summaryCard: {
    padding: 20,
    gap: 8,
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  scoreVal: {
    color: STUDIO.text,
    fontFamily: FONTS.serif,
    fontSize: 40,
    fontWeight: '600',
    letterSpacing: -1,
  },
  gainVal: {
    color: STUDIO.brandBright,
    fontFamily: FONTS.serif,
    fontSize: 40,
    fontWeight: '600',
    letterSpacing: -1,
  },
  scoreValCream: {
    color: STUDIO.inkOnCream,
    fontFamily: FONTS.serif,
    fontSize: 40,
    fontWeight: '600',
    letterSpacing: -1,
  },
  scoreTotal: {
    color: STUDIO.textMuted,
    fontSize: 14,
    fontWeight: '600',
  },
  scoreTotalCream: {
    color: STUDIO.mutedOnCream,
    fontSize: 14,
    fontWeight: '600',
  },
  cardNote: {
    color: STUDIO.textSecondary,
    fontSize: 12.5,
    lineHeight: 18,
  },
  cardNoteCream: {
    color: STUDIO.mutedOnCream,
    fontSize: 12.5,
    lineHeight: 18,
  },

  split: {
    gap: 16,
    alignItems: 'stretch',
  },
  tableCard: {
    overflow: 'hidden',
  },
  tableHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: STUDIO.borderSubtle,
  },
  tableHeading: {
    color: STUDIO.text,
    fontFamily: FONTS.serif,
    fontSize: 21,
    fontWeight: '500',
    marginTop: 2,
  },
  sectionHint: {
    color: STUDIO.textMuted,
    fontSize: 11.5,
  },
  tableRow: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    gap: 9,
  },
  tableBorder: {
    borderBottomWidth: 1,
    borderBottomColor: STUDIO.borderSubtle,
  },
  tableTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  metricName: {
    color: STUDIO.text,
    fontSize: 13.5,
    fontWeight: '600',
  },
  valuesCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  oldVal: {
    color: STUDIO.textMuted,
    fontSize: 12.5,
  },
  newVal: {
    color: STUDIO.text,
    fontSize: 14,
    fontWeight: '700',
  },
  deltaPill: {
    backgroundColor: STUDIO.positiveSoft,
    borderWidth: 1,
    borderColor: STUDIO.positiveBorder,
    borderRadius: STUDIO.radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  deltaTxt: {
    color: STUDIO.positive,
    fontSize: 10.5,
    fontWeight: '700',
  },
  radarCard: {
    padding: 20,
    gap: 4,
  },
});
