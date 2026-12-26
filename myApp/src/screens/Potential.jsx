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
import { STUDIO } from '../theme/tokens';
import AppShell from '../components/AppShell';
import {
  Badge,
  Card,
  FeedbackState,
  LoadingState,
  ProgressBar,
  SectionLabel,
} from '../components/ui/Primitives';

const CACHE_KEY = 'analyze_cache_v3';
const METRIC_KEYS = ['Hairline', 'Density', 'Scalp Health', 'Thickness', 'Shed Control', 'DHT Blocking'];

const safeNum = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

export default function PotentialScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width >= STUDIO.layout.desktopBreakpoint;
  const isTablet = width >= STUDIO.layout.tabletBreakpoint && !isDesktop;

  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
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
          contentContainerStyle={[styles.scrollOuter, isDesktop && styles.scrollOuterDesktop]}
        >
          <View style={styles.container}>
            <View style={styles.header}>
              <SectionLabel>12-Week Projection</SectionLabel>
              <Text style={styles.title}>Projected Outlook</Text>
              <Text style={styles.subtitle}>
                Side-by-side comparison of your baseline assessment and achievable peak with
                consistent protocol adherence.
              </Text>
            </View>

            {/* 3-Column Comparison Strip */}
            <View style={[styles.summaryGrid, isDesktop || isTablet ? styles.row : styles.col]}>
              <Card style={[styles.summaryCard, (isDesktop || isTablet) && { flex: 1 }]}>
                <SectionLabel>STARTING POTENTIAL</SectionLabel>
                <View style={styles.scoreRow}>
                  <Text style={[styles.scoreVal, STUDIO.tabular]}>{data.present.toFixed(1)}</Text>
                  <Text style={styles.scoreTotal}>/10</Text>
                </View>
                <Text style={styles.cardNote}>Baseline score before starting your regimen.</Text>
              </Card>

              <Card style={[styles.gainCard, (isDesktop || isTablet) && { flex: 0.9 }]}>
                <SectionLabel style={{ color: STUDIO.positive }}>Estimated Upside</SectionLabel>
                <View style={styles.scoreRow}>
                  <Text style={[styles.gainVal, STUDIO.tabular]}>+{netGain.toFixed(1)}</Text>
                  <Text style={styles.scoreTotal}>pts</Text>
                </View>
                <Badge label="12-Week Window" tone="positive" icon="trending-up-outline" />
              </Card>

              <Card style={[styles.peakCard, (isDesktop || isTablet) && { flex: 1 }]}>
                <SectionLabel style={{ color: STUDIO.brand }}>Projected Peak</SectionLabel>
                <View style={styles.scoreRow}>
                  <Text style={[styles.scoreVal, STUDIO.tabular]}>{data.future.toFixed(1)}</Text>
                  <Text style={styles.scoreTotal}>/10</Text>
                </View>
                <Text style={styles.cardNote}>Target with full adherence to scheduled tasks.</Text>
              </Card>
            </View>

            {/* Range Breakdown Table */}
            <View style={styles.sectionHeader}>
              <SectionLabel>Indicator Breakdown</SectionLabel>
              <Text style={styles.sectionHint}>Vertical marker indicates baseline position</Text>
            </View>

            <Card padded={false} style={styles.tableCard}>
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
                    <View style={styles.labelCol}>
                      <Text style={styles.metricName}>{key}</Text>
                    </View>

                    <View style={styles.barCol}>
                      <ProgressBar
                        percent={f * 10}
                        markerPercent={p * 10}
                        color={STUDIO.positive}
                        trackColor={STUDIO.borderSubtle}
                        height={4}
                      />
                    </View>

                    <View style={styles.valuesCol}>
                      <Text style={[styles.oldVal, STUDIO.tabular]}>{p.toFixed(1)}</Text>
                      <Ionicons name="arrow-forward" size={12} color={STUDIO.textMuted} />
                      <Text style={[styles.newVal, STUDIO.tabular]}>{f.toFixed(1)}</Text>
                      <View style={styles.deltaPill}>
                        <Text style={[styles.deltaTxt, STUDIO.tabular]}>+{diff.toFixed(1)}</Text>
                      </View>
                    </View>
                  </View>
                );
              })}
            </Card>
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
  scrollOuterDesktop: {
    paddingHorizontal: 32,
    paddingTop: 28,
    paddingBottom: 56,
  },
  container: {
    width: '100%',
    maxWidth: STUDIO.layout.maxContentWidth,
    alignSelf: 'center',
    gap: 20,
  },
  header: {
    paddingBottom: 18,
    borderBottomWidth: 1,
    borderBottomColor: STUDIO.borderSubtle,
    gap: 4,
  },
  title: {
    color: STUDIO.text,
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.7,
  },
  subtitle: {
    color: STUDIO.textSecondary,
    fontSize: 13.5,
    lineHeight: 20,
    maxWidth: 620,
  },

  row: { flexDirection: 'row' },
  col: { flexDirection: 'column' },
  summaryGrid: {
    gap: 14,
  },
  summaryCard: {
    gap: 8,
  },
  gainCard: {
    gap: 8,
    backgroundColor: STUDIO.positiveSoft,
    borderColor: STUDIO.positiveBorder,
  },
  peakCard: {
    gap: 8,
    backgroundColor: STUDIO.surfaceElevated,
    borderColor: STUDIO.brandBorder,
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  scoreVal: {
    color: STUDIO.text,
    fontSize: 38,
    fontWeight: '700',
    letterSpacing: -1.2,
  },
  gainVal: {
    color: STUDIO.positive,
    fontSize: 38,
    fontWeight: '700',
    letterSpacing: -1.2,
  },
  scoreTotal: {
    color: STUDIO.textMuted,
    fontSize: 14,
    fontWeight: '600',
  },
  cardNote: {
    color: STUDIO.textSecondary,
    fontSize: 12.5,
    lineHeight: 18,
  },

  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  sectionHint: {
    color: STUDIO.textMuted,
    fontSize: 11.5,
  },

  tableCard: {
    overflow: 'hidden',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    paddingHorizontal: 18,
    paddingVertical: 15,
    gap: 14,
  },
  tableBorder: {
    borderBottomWidth: 1,
    borderBottomColor: STUDIO.borderSubtle,
  },
  labelCol: {
    minWidth: 120,
    flex: 0.7,
  },
  metricName: {
    color: STUDIO.text,
    fontSize: 13.5,
    fontWeight: '600',
  },
  barCol: {
    flex: 1.3,
    minWidth: 130,
  },
  valuesCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  oldVal: {
    color: STUDIO.textMuted,
    fontSize: 13,
    minWidth: 24,
    textAlign: 'right',
  },
  newVal: {
    color: STUDIO.text,
    fontSize: 14,
    fontWeight: '700',
    minWidth: 24,
    textAlign: 'right',
  },
  deltaPill: {
    backgroundColor: STUDIO.positiveSoft,
    borderWidth: 1,
    borderColor: STUDIO.positiveBorder,
    borderRadius: STUDIO.radius.xs,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginLeft: 2,
  },
  deltaTxt: {
    color: STUDIO.positive,
    fontSize: 11,
    fontWeight: '700',
  },
});
