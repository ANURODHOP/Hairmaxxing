import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { getStreakState } from '../services/streakService';
import { FONTS, STUDIO } from '../theme/tokens';
import AppShell from '../components/AppShell';
import {
  Badge,
  Card,
  LoadingState,
  ProgressBar,
  RingProgress,
  SectionLabel,
} from '../components/ui/Primitives';

const MILESTONES = [3, 7, 14, 30, 60, 90];
const RHYTHM_DAYS = Array.from({ length: 14 }, (_, i) => i + 1);

function getGuidance(streak) {
  if (streak === 0) {
    return 'Complete today’s full checklist to ignite your consistency log.';
  }
  if (streak < 7) {
    return 'Early rhythm established. Daily repetition cements adherence through week one.';
  }
  if (streak < 30) {
    return 'Strong multi-week momentum. Consistent scalp care compounds steadily over 90 days.';
  }
  return 'Sustained discipline. Continue weekly milestone check-ins to verify objective gains.';
}

export default function StreakScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width >= STUDIO.layout.desktopBreakpoint;
  const isTiny = width < STUDIO.layout.compactBreakpoint;

  const [streakData, setStreakData] = useState({
    currentStreak: 0,
    longestStreak: 0,
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadStreak = async () => {
      const state = await getStreakState();
      setStreakData(state);
      setIsLoading(false);
    };
    loadStreak();
  }, []);

  const current = streakData.currentStreak || 0;
  const longest = streakData.longestStreak || 0;
  const nextMilestone = MILESTONES.find((m) => m > current) || 90;
  const ringPct = Math.min((current / nextMilestone) * 100, 100);

  return (
    <AppShell activeTab="streak">
      {isLoading ? (
        <LoadingState label="Loading adherence metrics…" />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollOuter,
            isTiny && styles.scrollOuterTiny,
            isDesktop && styles.scrollOuterDesktop,
          ]}
        >
          <View style={styles.container}>
            <View style={styles.header}>
              <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={10}>
                <Ionicons name="arrow-back" size={18} color={STUDIO.text} />
              </TouchableOpacity>
              <View style={{ flex: 1, minWidth: 0 }}>
                <SectionLabel>Consistency Tracker</SectionLabel>
                <Text style={styles.title}>STREAK</Text>
              </View>
              <Badge label={`Goal: ${nextMilestone}d`} tone="brand" />
            </View>

            {/* Cream Editorial Hero Adherence Panel */}
            <Card variant="cream" style={styles.heroCard}>
              <View style={[styles.heroRow, isDesktop ? styles.row : styles.colCenter]}>
                <RingProgress
                  percent={ringPct}
                  size={isTiny ? 132 : 162}
                  strokeWidth={10}
                  color={current > 0 ? STUDIO.brand : 'rgba(26,22,19,0.22)'}
                  trackColor="rgba(26,22,19,0.10)"
                >
                  <View style={styles.ringInner}>
                    <Text style={[styles.ringNum, STUDIO.tabular, isTiny && { fontSize: 38 }]}>
                      {current}
                    </Text>
                    <Text style={styles.ringUnit}>{current === 1 ? 'day' : 'days'}</Text>
                  </View>
                </RingProgress>

                <View style={[styles.heroCopy, !isDesktop && { alignItems: 'center' }]}>
                  <SectionLabel onCream>Active Adherence</SectionLabel>
                  <Text
                    style={[
                      styles.heroHeadline,
                      isTiny && { fontSize: 22 },
                      !isDesktop && { textAlign: 'center' },
                    ]}
                  >
                    {current === 0
                      ? 'Ready to begin Day 1'
                      : `${current} consecutive day${current === 1 ? '' : 's'} logged`}
                  </Text>
                  <Text style={[styles.heroBody, !isDesktop && { textAlign: 'center' }]}>
                    {getGuidance(current)}
                  </Text>

                  <View style={styles.nextBarWrap}>
                    <View style={styles.nextBarLabels}>
                      <Text style={styles.nextLabel}>Progress to {nextMilestone}-day mark</Text>
                      <Text style={[styles.nextPct, STUDIO.tabular]}>{Math.round(ringPct)}%</Text>
                    </View>
                    <ProgressBar
                      percent={ringPct}
                      color={STUDIO.brand}
                      height={5}
                      trackColor="rgba(26,22,19,0.10)"
                    />
                  </View>
                </View>
              </View>
            </Card>

            {/* KPI Row */}
            <View style={[styles.kpiRow, isTiny && styles.kpiRowTiny]}>
              <Card style={[styles.kpiCard, isTiny && { width: '47.5%' }]}>
                <View style={styles.kpiTop}>
                  <Ionicons name="flame" size={16} color={STUDIO.brandBright} />
                  <SectionLabel>Current</SectionLabel>
                </View>
                <Text style={[styles.kpiValue, STUDIO.tabular]}>{current}</Text>
                <Text style={styles.kpiSub}>Active days</Text>
              </Card>

              <Card style={[styles.kpiCard, isTiny && { width: '47.5%' }]}>
                <View style={styles.kpiTop}>
                  <Ionicons name="trophy-outline" size={16} color={STUDIO.positive} />
                  <SectionLabel>Longest</SectionLabel>
                </View>
                <Text style={[styles.kpiValue, STUDIO.tabular]}>{longest}</Text>
                <Text style={styles.kpiSub}>Best run</Text>
              </Card>

              <Card style={[styles.kpiCard, isTiny && { width: '100%' }]}>
                <View style={styles.kpiTop}>
                  <Ionicons name="flag-outline" size={16} color={STUDIO.sand} />
                  <SectionLabel>Next Target</SectionLabel>
                </View>
                <Text style={[styles.kpiValue, STUDIO.tabular]}>{nextMilestone}d</Text>
                <Text style={styles.kpiSub}>Milestone mark</Text>
              </Card>
            </View>

            {/* 14-Day Rhythm Strip */}
            <Card style={styles.rhythmCard}>
              <View style={styles.rhythmHeader}>
                <View>
                  <SectionLabel>Two-Week Cadence</SectionLabel>
                  <Text style={styles.cardSerif}>Adherence Rhythm</Text>
                </View>
                <Text style={[styles.rhythmMeta, STUDIO.tabular]}>
                  {Math.min(current, 14)} / 14 filled
                </Text>
              </View>
              <View style={styles.rhythmGrid}>
                {RHYTHM_DAYS.map((d) => {
                  const filled = d <= current;
                  const active = d === current + 1;
                  return (
                    <View
                      key={d}
                      style={[
                        styles.rhythmCell,
                        filled && styles.rhythmCellFilled,
                        active && styles.rhythmCellNext,
                      ]}
                    >
                      <Text
                        style={[
                          styles.rhythmNum,
                          STUDIO.tabular,
                          filled && { color: '#18130E', fontWeight: '700' },
                          active && { color: STUDIO.brandBright },
                        ]}
                      >
                        {d}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </Card>

            {/* Milestone Track */}
            <Card style={styles.milestonesCard}>
              <SectionLabel style={{ marginBottom: 14 }}>Adherence Milestones</SectionLabel>
              <View style={styles.milestoneTrack}>
                {MILESTONES.map((m) => {
                  const achieved = longest >= m || current >= m;
                  const isNext = !achieved && m === nextMilestone;
                  return (
                    <View
                      key={m}
                      style={[
                        styles.milestoneItem,
                        achieved && styles.milestoneAchieved,
                        isNext && styles.milestoneNext,
                        isTiny && { width: '30.5%', minWidth: 0 },
                      ]}
                    >
                      <Ionicons
                        name={achieved ? 'checkmark-circle' : isNext ? 'radio-button-on' : 'ellipse-outline'}
                        size={17}
                        color={achieved ? STUDIO.positive : isNext ? STUDIO.brandBright : STUDIO.textMuted}
                      />
                      <Text
                        style={[
                          styles.milestoneLabel,
                          STUDIO.tabular,
                          achieved && { color: STUDIO.text },
                          isNext && { color: STUDIO.brandBright },
                        ]}
                      >
                        {m}d
                      </Text>
                      <Text style={styles.milestoneState}>
                        {achieved ? 'Reached' : isNext ? 'Next' : 'Locked'}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </Card>
          </View>
        </ScrollView>
      )}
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

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: STUDIO.borderSubtle,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: STUDIO.radius.md,
    backgroundColor: STUDIO.surface,
    borderWidth: 1,
    borderColor: STUDIO.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    ...STUDIO.webPointer,
  },
  title: {
    color: STUDIO.text,
    fontFamily: FONTS.serif,
    fontSize: 24,
    fontWeight: '500',
    letterSpacing: 0.4,
    marginTop: 1,
  },

  heroCard: {
    padding: 24,
  },
  heroRow: {
    gap: 24,
    alignItems: 'center',
  },
  row: { flexDirection: 'row' },
  colCenter: { flexDirection: 'column', alignItems: 'center' },

  ringInner: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringNum: {
    color: STUDIO.inkOnCream,
    fontFamily: FONTS.serif,
    fontSize: 48,
    fontWeight: '600',
    lineHeight: 50,
  },
  ringUnit: {
    color: STUDIO.mutedOnCream,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1.1,
  },

  heroCopy: {
    flex: 1,
    gap: 8,
    width: '100%',
  },
  heroHeadline: {
    color: STUDIO.inkOnCream,
    fontFamily: FONTS.serif,
    fontSize: 26,
    fontWeight: '500',
  },
  heroBody: {
    color: STUDIO.mutedOnCream,
    fontSize: 13.5,
    lineHeight: 20,
    maxWidth: 460,
  },
  nextBarWrap: {
    width: '100%',
    maxWidth: 400,
    marginTop: 8,
    gap: 7,
  },
  nextBarLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  nextLabel: {
    color: STUDIO.mutedOnCream,
    fontSize: 12,
  },
  nextPct: {
    color: STUDIO.inkOnCream,
    fontSize: 12,
    fontWeight: '700',
  },

  kpiRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  kpiRowTiny: {
    gap: 10,
  },
  kpiCard: {
    flex: 1,
    minWidth: 115,
    padding: 18,
    gap: 5,
  },
  kpiTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  kpiValue: {
    color: STUDIO.text,
    fontFamily: FONTS.serif,
    fontSize: 32,
    fontWeight: '600',
  },
  kpiSub: {
    color: STUDIO.textMuted,
    fontSize: 12,
  },

  rhythmCard: {
    padding: 20,
    gap: 14,
  },
  rhythmHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
    gap: 8,
  },
  cardSerif: {
    color: STUDIO.text,
    fontFamily: FONTS.serif,
    fontSize: 20,
    fontWeight: '500',
    marginTop: 2,
  },
  rhythmMeta: {
    color: STUDIO.brandBright,
    fontSize: 12,
    fontWeight: '600',
  },
  rhythmGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  rhythmCell: {
    width: 34,
    height: 34,
    borderRadius: STUDIO.radius.sm,
    backgroundColor: STUDIO.surfaceInset,
    borderWidth: 1,
    borderColor: STUDIO.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rhythmCellFilled: {
    backgroundColor: STUDIO.brand,
    borderColor: STUDIO.brand,
  },
  rhythmCellNext: {
    borderColor: STUDIO.brandBorder,
    backgroundColor: STUDIO.brandSoft,
  },
  rhythmNum: {
    color: STUDIO.textMuted,
    fontSize: 11.5,
    fontWeight: '600',
  },

  milestonesCard: {
    padding: 20,
  },
  milestoneTrack: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  milestoneItem: {
    flex: 1,
    minWidth: 82,
    backgroundColor: STUDIO.surfaceInset,
    borderWidth: 1,
    borderColor: STUDIO.border,
    borderRadius: STUDIO.radius.md,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 6,
  },
  milestoneAchieved: {
    borderColor: STUDIO.positiveBorder,
    backgroundColor: STUDIO.positiveSoft,
  },
  milestoneNext: {
    borderColor: STUDIO.brandBorder,
    backgroundColor: STUDIO.surfaceElevated,
  },
  milestoneLabel: {
    color: STUDIO.textSecondary,
    fontSize: 15,
    fontWeight: '700',
  },
  milestoneState: {
    color: STUDIO.textMuted,
    fontSize: 10.5,
    fontWeight: '500',
  },
});
