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
import { STUDIO } from '../theme/tokens';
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

function getGuidance(streak) {
  if (streak === 0) {
    return 'Complete today’s full checklist to start your consistency log.';
  }
  if (streak < 7) {
    return 'Early rhythm established. Daily repetition strengthens adherence through week one.';
  }
  if (streak < 30) {
    return 'Strong multi-week momentum. Consistent topical and scalp routines compound over 90 days.';
  }
  return 'Sustained discipline. Continue weekly milestone check-ins to track objective density trends.';
}

export default function StreakScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width >= STUDIO.layout.desktopBreakpoint;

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
          contentContainerStyle={[styles.scrollOuter, isDesktop && styles.scrollOuterDesktop]}
        >
          <View style={styles.container}>
            <View style={styles.header}>
              <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={10}>
                <Ionicons name="arrow-back" size={18} color={STUDIO.textSecondary} />
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <SectionLabel>Consistency Tracker</SectionLabel>
                <Text style={styles.title}>STREAK</Text>
              </View>
              <Badge label={`Next: ${nextMilestone}d`} tone="brand" />
            </View>

            {/* Hero Adherence Panel */}
            <Card style={styles.heroCard}>
              <View style={[styles.heroRow, isDesktop ? styles.row : styles.colCenter]}>
                <RingProgress
                  percent={ringPct}
                  size={156}
                  strokeWidth={9}
                  color={current > 0 ? STUDIO.brand : STUDIO.borderStrong}
                  trackColor={STUDIO.borderSubtle}
                >
                  <View style={styles.ringInner}>
                    <Text style={[styles.ringNum, STUDIO.tabular]}>{current}</Text>
                    <Text style={styles.ringUnit}>{current === 1 ? 'day' : 'days'}</Text>
                  </View>
                </RingProgress>

                <View style={[styles.heroCopy, !isDesktop && { alignItems: 'center' }]}>
                  <SectionLabel>Active Adherence</SectionLabel>
                  <Text style={[styles.heroHeadline, !isDesktop && { textAlign: 'center' }]}>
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
                      <Text style={[styles.nextPct, STUDIO.tabular]}>
                        {Math.round(ringPct)}%
                      </Text>
                    </View>
                    <ProgressBar
                      percent={ringPct}
                      color={STUDIO.brand}
                      height={4}
                      trackColor={STUDIO.borderSubtle}
                    />
                  </View>
                </View>
              </View>
            </Card>

            {/* KPI Strip */}
            <View style={styles.kpiRow}>
              <Card style={styles.kpiCard}>
                <View style={styles.kpiTop}>
                  <Ionicons name="flame-outline" size={16} color={STUDIO.brand} />
                  <SectionLabel>Current</SectionLabel>
                </View>
                <Text style={[styles.kpiValue, STUDIO.tabular]}>{current}</Text>
                <Text style={styles.kpiSub}>Active streak days</Text>
              </Card>

              <Card style={styles.kpiCard}>
                <View style={styles.kpiTop}>
                  <Ionicons name="trophy-outline" size={16} color={STUDIO.positive} />
                  <SectionLabel>Longest</SectionLabel>
                </View>
                <Text style={[styles.kpiValue, STUDIO.tabular]}>{longest}</Text>
                <Text style={styles.kpiSub}>Personal record</Text>
              </Card>

              <Card style={styles.kpiCard}>
                <View style={styles.kpiTop}>
                  <Ionicons name="flag-outline" size={16} color={STUDIO.textSecondary} />
                  <SectionLabel>Target</SectionLabel>
                </View>
                <Text style={[styles.kpiValue, STUDIO.tabular]}>{nextMilestone}d</Text>
                <Text style={styles.kpiSub}>Next milestone</Text>
              </Card>
            </View>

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
                      ]}
                    >
                      <Ionicons
                        name={achieved ? 'checkmark-circle' : isNext ? 'radio-button-on' : 'ellipse-outline'}
                        size={16}
                        color={achieved ? STUDIO.positive : isNext ? STUDIO.brand : STUDIO.textMuted}
                      />
                      <Text
                        style={[
                          styles.milestoneLabel,
                          STUDIO.tabular,
                          achieved && { color: STUDIO.text },
                          isNext && { color: STUDIO.brand },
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
  scrollOuterDesktop: {
    paddingHorizontal: 32,
    paddingTop: 28,
    paddingBottom: 56,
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
    gap: 14,
    paddingBottom: 18,
    borderBottomWidth: 1,
    borderBottomColor: STUDIO.borderSubtle,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: STUDIO.radius.md,
    backgroundColor: STUDIO.surface,
    borderWidth: 1,
    borderColor: STUDIO.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...STUDIO.webPointer,
  },
  title: {
    color: STUDIO.text,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: 0.4,
    marginTop: 2,
  },

  heroCard: {
    padding: 26,
  },
  heroRow: {
    gap: 28,
    alignItems: 'center',
  },
  row: { flexDirection: 'row' },
  colCenter: { flexDirection: 'column', alignItems: 'center' },

  ringInner: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringNum: {
    color: STUDIO.text,
    fontSize: 44,
    fontWeight: '700',
    letterSpacing: -1.4,
    lineHeight: 48,
  },
  ringUnit: {
    color: STUDIO.textMuted,
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },

  heroCopy: {
    flex: 1,
    gap: 8,
    width: '100%',
  },
  heroHeadline: {
    color: STUDIO.text,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  heroBody: {
    color: STUDIO.textSecondary,
    fontSize: 13.5,
    lineHeight: 20,
    maxWidth: 460,
  },
  nextBarWrap: {
    width: '100%',
    maxWidth: 400,
    marginTop: 10,
    gap: 7,
  },
  nextBarLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  nextLabel: {
    color: STUDIO.textMuted,
    fontSize: 12,
  },
  nextPct: {
    color: STUDIO.text,
    fontSize: 12,
    fontWeight: '600',
  },

  kpiRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  kpiCard: {
    flex: 1,
    minWidth: 105,
    padding: 18,
    gap: 6,
  },
  kpiTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  kpiValue: {
    color: STUDIO.text,
    fontSize: 30,
    fontWeight: '700',
    letterSpacing: -0.8,
  },
  kpiSub: {
    color: STUDIO.textMuted,
    fontSize: 12,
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
    minWidth: 88,
    backgroundColor: STUDIO.surfaceInset,
    borderWidth: 1,
    borderColor: STUDIO.border,
    borderRadius: STUDIO.radius.md,
    paddingVertical: 14,
    paddingHorizontal: 10,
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
    fontSize: 11,
    fontWeight: '500',
  },
});
