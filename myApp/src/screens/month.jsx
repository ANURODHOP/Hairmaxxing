import React, { useEffect, useMemo, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  AppState,
  useWindowDimensions,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { doc, getDoc } from 'firebase/firestore';

import { getLocalDayKey, getAppDayNumber } from '../utils/dateUtils';
import { getLastActiveDayKey, setLastActiveDayKey, finalizeDay } from '../utils/offlineSync';
import { getStreakState, processMissedDays } from '../services/streakService';
import { auth, db } from '../config/firebase.js';
import { useAuth } from '../context/AuthContext';
import { STUDIO } from '../theme/tokens';
import AppShell from '../components/AppShell';
import {
  Badge,
  Card,
  LoadingState,
  ProgressBar,
  SectionLabel,
  StudioButton,
} from '../components/ui/Primitives';

const MONTH_DATA_CACHE_KEY = 'month_data_cache';

async function loadMonthDataCache() {
  try {
    const raw = await AsyncStorage.getItem(MONTH_DATA_CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function saveMonthDataCache(displayDays, startDateKey) {
  try {
    await AsyncStorage.setItem(
      MONTH_DATA_CACHE_KEY,
      JSON.stringify({ displayDays, startDateKey, cachedAt: Date.now() })
    );
  } catch {
    // Non-critical
  }
}

function buildPhases(days) {
  return [
    {
      id: 1,
      eyebrow: 'MONTH 1 · DAYS 1–30',
      title: 'Foundation Phase',
      summary: 'Establish scalp hygiene cadence, circulation routine, and baseline milestone logs.',
      subtitle: days > 30 ? 'Completed' : `${Math.max(1, days)} / 30 days`,
      progress: Math.min(days / 30, 1),
      locked: false,
      completed: days > 30,
      active: days <= 30,
      milestones: [7, 14, 21, 28],
    },
    {
      id: 2,
      eyebrow: 'MONTH 2 · DAYS 31–60',
      title: 'Growth Phase',
      summary: 'Sustain active follicle stimulation and evaluate mid-program density markers.',
      subtitle: days > 60 ? 'Completed' : days > 30 ? `${days - 30} / 30 days` : 'Starts Day 31',
      progress: days > 30 ? Math.min((days - 30) / 30, 1) : 0,
      locked: days <= 30,
      completed: days > 60,
      active: days > 30 && days <= 60,
      milestones: [37, 44, 51, 58],
    },
    {
      id: 3,
      eyebrow: 'MONTH 3 · DAYS 61–90',
      title: 'Consolidation Phase',
      summary: 'Lock in retention habits and capture final 90-day comparative assessments.',
      subtitle: days > 90 ? 'Completed' : days > 60 ? `${days - 60} / 30 days` : 'Starts Day 61',
      progress: days > 60 ? Math.min((days - 60) / 30, 1) : 0,
      locked: days <= 60,
      completed: days > 90,
      active: days > 60 && days <= 90,
      milestones: [67, 74, 81, 88],
    },
  ];
}

export default function HairJourneyScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const isDesktop = width >= STUDIO.layout.desktopBreakpoint;
  const isTablet = width >= STUDIO.layout.tabletBreakpoint && !isDesktop;

  const [displayDays, setDisplayDays] = useState(0);
  const [isExpired, setIsExpired] = useState(false);
  const [isFetching, setIsFetching] = useState(true);
  const [streakCount, setStreakCount] = useState(0);

  const parseDaysFromUserDoc = useCallback((data) => {
    if (!data || !data.currentPeriodStart) {
      return { displayDays: 1, startDateKey: null };
    }
    const startMs =
      typeof data.currentPeriodStart === 'number'
        ? data.currentPeriodStart
        : typeof data.currentPeriodStart?.toMillis === 'function'
          ? data.currentPeriodStart.toMillis()
          : Date.parse(String(data.currentPeriodStart));
    const startDate = new Date(Number.isFinite(startMs) ? startMs : Date.now());
    const startDateKey = getLocalDayKey(startDate);
    const currentDateKey = getLocalDayKey();
    const days = getAppDayNumber(startDateKey, currentDateKey);
    return { displayDays: Math.max(1, days), startDateKey };
  }, []);

  const refreshMonthDataFromFirebase = useCallback(async () => {
    const uid = auth.currentUser?.uid || user?.uid || 'offline_guest';
    try {
      let data = {};
      const localRaw = await AsyncStorage.getItem(`@hairmaxxing_user_doc_${uid}`);
      if (localRaw) {
        data = JSON.parse(localRaw);
      }

      if (auth.currentUser) {
        const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
        if (userDoc.exists()) {
          data = { ...data, ...userDoc.data() };
        }
      }

      const { displayDays: freshDays, startDateKey } = parseDaysFromUserDoc(data);
      const isActive = true;

      if (isActive) {
        setDisplayDays(freshDays);
        setIsExpired(false);
      } else {
        setDisplayDays(Math.min(freshDays, 30));
        setIsExpired(true);
      }

      await saveMonthDataCache(freshDays, startDateKey);
    } catch (error) {
      console.warn('[month.jsx] Background refresh failed (cached data shown):', error);
    }
  }, [parseDaysFromUserDoc, user?.uid]);

  useEffect(() => {
    const loadMonthData = async () => {
      if (!auth.currentUser && !user) {
        setDisplayDays(1);
        setIsFetching(false);
        return;
      }

      const cached = await loadMonthDataCache();
      if (cached && typeof cached.displayDays === 'number' && cached.displayDays > 0) {
        let instantDays = cached.displayDays;
        if (cached.startDateKey) {
          instantDays = getAppDayNumber(cached.startDateKey, getLocalDayKey());
        }
        setDisplayDays(instantDays);
        setIsFetching(false);
        refreshMonthDataFromFirebase();
      } else {
        await refreshMonthDataFromFirebase();
        setIsFetching(false);
      }
    };

    loadMonthData();
  }, [refreshMonthDataFromFirebase, user]);

  useEffect(() => {
    const handleLifecycle = async () => {
      if (isFetching || displayDays === 0) return;

      const todayKey = getLocalDayKey();
      const lastActive = await getLastActiveDayKey();

      const state = await getStreakState();
      setStreakCount(state.currentStreak);

      if (lastActive && lastActive !== todayKey) {
        const cachedMonth = await loadMonthDataCache();
        let lastActiveDayNumber = displayDays - 1;
        if (cachedMonth && cachedMonth.startDateKey) {
          lastActiveDayNumber = getAppDayNumber(cachedMonth.startDateKey, lastActive);
          const newDisplayDays = getAppDayNumber(cachedMonth.startDateKey, todayKey);
          setDisplayDays(newDisplayDays);
          await saveMonthDataCache(newDisplayDays, cachedMonth.startDateKey);
        }

        await finalizeDay(lastActiveDayNumber, lastActive);
        await processMissedDays(todayKey);

        const newState = await getStreakState();
        setStreakCount(newState.currentStreak);
      }

      await setLastActiveDayKey(todayKey);
    };

    handleLifecycle();

    const sub = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active') {
        handleLifecycle();
      }
    });

    return () => sub.remove();
  }, [isFetching, displayDays]);

  const handleRenew = () => {
    router.replace('/Dashboard');
  };

  const openPhaseDays = () => {
    if (isExpired) return;
    router.push({
      pathname: '/day',
      params: {
        days: String(displayDays),
        isExpired: String(isExpired),
      },
    });
  };

  const phases = useMemo(() => buildPhases(displayDays), [displayDays]);
  const overallProgress = Math.min(Math.round((displayDays / 90) * 100), 100);
  const currentPhase = Math.min(Math.floor(Math.max(0, displayDays - 1) / 30) + 1, 3);

  return (
    <AppShell activeTab="journey">
      {isFetching ? (
        <LoadingState label="Loading your program…" />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollOuter,
            isDesktop && styles.scrollOuterDesktop,
            isExpired && { paddingBottom: 120 },
          ]}
        >
          <View style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
              <View style={{ flex: 1 }}>
                <SectionLabel>90-Day Protocol</SectionLabel>
                <Text style={styles.title}>Your Program</Text>
                <Text style={styles.subtitle}>
                  Structured three-phase regimen with weekly milestone reviews.
                </Text>
              </View>

              <TouchableOpacity
                style={styles.streakPill}
                onPress={() => router.push('/streak')}
                activeOpacity={0.8}
              >
                <Ionicons name="ribbon-outline" size={16} color={STUDIO.brand} />
                <Text style={[styles.streakNum, STUDIO.tabular]}>{streakCount}</Text>
                <Text style={styles.streakLabel}>day streak</Text>
              </TouchableOpacity>
            </View>

            {/* KPI Strip */}
            <View style={[styles.kpiGrid, isTablet || isDesktop ? styles.row : styles.rowCompact]}>
              <Card style={styles.kpiCard}>
                <SectionLabel>Active Day</SectionLabel>
                <View style={styles.kpiValueRow}>
                  <Text style={[styles.kpiValue, STUDIO.tabular]}>{displayDays}</Text>
                  <Text style={styles.kpiSuffix}>/ 90</Text>
                </View>
              </Card>

              <Card style={styles.kpiCard}>
                <SectionLabel>Completion</SectionLabel>
                <View style={styles.kpiValueRow}>
                  <Text style={[styles.kpiValue, STUDIO.tabular]}>{overallProgress}%</Text>
                </View>
              </Card>

              <Card style={styles.kpiCard}>
                <SectionLabel>Phase</SectionLabel>
                <View style={styles.kpiValueRow}>
                  <Text style={[styles.kpiValue, STUDIO.tabular]}>Phase {currentPhase}</Text>
                </View>
              </Card>
            </View>

            {/* Overall Progress Bar */}
            <Card style={styles.progressCard}>
              <View style={styles.progressHeader}>
                <Text style={styles.progressTitle}>Overall 90-Day Trajectory</Text>
                <Text style={[styles.progressMeta, STUDIO.tabular]}>
                  Day {displayDays} of 90
                </Text>
              </View>
              <ProgressBar
                percent={overallProgress}
                color={STUDIO.brand}
                height={5}
                trackColor={STUDIO.borderSubtle}
              />
              <View style={styles.phaseTickRow}>
                <Text style={styles.tickText}>Start</Text>
                <Text style={styles.tickText}>Day 30</Text>
                <Text style={styles.tickText}>Day 60</Text>
                <Text style={styles.tickText}>Day 90</Text>
              </View>
            </Card>

            {/* Phases Grid */}
            <View style={styles.sectionHeader}>
              <SectionLabel>Program Phases</SectionLabel>
              <Text style={styles.sectionHint}>Select an active phase to open daily checklist</Text>
            </View>

            <View style={[styles.phasesGrid, isDesktop ? styles.row : styles.col]}>
              {phases.map((phase) => {
                const pct = Math.round(phase.progress * 100);
                const disabled = phase.locked || isExpired;

                return (
                  <TouchableOpacity
                    key={phase.id}
                    activeOpacity={disabled ? 1 : 0.85}
                    disabled={disabled}
                    onPress={openPhaseDays}
                    style={[
                      styles.phaseCard,
                      isDesktop && { flex: 1 },
                      phase.active && styles.phaseCardActive,
                      phase.locked && styles.phaseCardLocked,
                    ]}
                  >
                    <View style={styles.phaseTop}>
                      <SectionLabel>{phase.eyebrow}</SectionLabel>
                      {phase.completed ? (
                        <Badge label="Done" tone="positive" icon="checkmark" />
                      ) : phase.locked ? (
                        <Badge label="Locked" tone="neutral" icon="lock-closed-outline" />
                      ) : (
                        <Badge label="Active" tone="brand" />
                      )}
                    </View>

                    <Text
                      style={[
                        styles.phaseTitle,
                        phase.locked && { color: STUDIO.textSecondary },
                      ]}
                    >
                      {phase.title}
                    </Text>
                    <Text style={styles.phaseSummary}>{phase.summary}</Text>

                    <View style={styles.phaseProgressBlock}>
                      <View style={styles.phaseProgressRow}>
                        <Text style={[styles.phaseSub, STUDIO.tabular]}>{phase.subtitle}</Text>
                        {!phase.locked ? (
                          <Text style={[styles.phasePct, STUDIO.tabular]}>{pct}%</Text>
                        ) : null}
                      </View>
                      <ProgressBar
                        percent={phase.locked ? 0 : pct}
                        color={phase.completed ? STUDIO.positive : STUDIO.brand}
                        height={3}
                        trackColor={STUDIO.borderSubtle}
                      />
                    </View>

                    <View style={styles.phaseFooter}>
                      <Text style={styles.milestoneNote}>
                        4 check-in milestones
                      </Text>
                      {!disabled ? (
                        <View style={styles.openLink}>
                          <Text style={styles.openLinkTxt}>Open schedule</Text>
                          <Ionicons name="arrow-forward" size={14} color={STUDIO.text} />
                        </View>
                      ) : null}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Quick Action Row */}
            <View style={[styles.quickRow, isTablet || isDesktop ? styles.row : styles.col]}>
              <TouchableOpacity
                style={[styles.quickCard, isTablet || isDesktop ? { flex: 1 } : null]}
                onPress={() =>
                  router.push({
                    pathname: '/DailyTask',
                    params: { day: String(displayDays), isEditable: 'true' },
                  })
                }
                activeOpacity={0.85}
              >
                <View style={styles.quickIconWrap}>
                  <Ionicons name="checkmark-done-outline" size={18} color={STUDIO.brand} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.quickTitle}>Today&apos;s Checklist</Text>
                  <Text style={styles.quickSub}>Jump straight into Day {displayDays} tasks</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={STUDIO.textMuted} />
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.quickCard, isTablet || isDesktop ? { flex: 1 } : null]}
                onPress={() =>
                  router.push({
                    pathname: '/WeeklySnapshot',
                    params: { weekEndDay: String(Math.max(7, Math.ceil(displayDays / 7) * 7)) },
                  })
                }
                activeOpacity={0.85}
              >
                <View style={styles.quickIconWrap}>
                  <Ionicons name="document-text-outline" size={18} color={STUDIO.textSecondary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.quickTitle}>Weekly Progress Review</Text>
                  <Text style={styles.quickSub}>Read your structured weekly summary</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={STUDIO.textMuted} />
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      )}

      {isExpired ? (
        <View style={styles.expiredBanner}>
          <View style={{ flex: 1 }}>
            <Text style={styles.expiredTitle}>Subscription Ended</Text>
            <Text style={styles.expiredSub}>Renew to continue logging daily protocol progress.</Text>
          </View>
          <StudioButton label="Renew" onPress={handleRenew} />
        </View>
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 14,
    paddingBottom: 18,
    borderBottomWidth: 1,
    borderBottomColor: STUDIO.borderSubtle,
  },
  title: {
    color: STUDIO.text,
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.7,
    marginTop: 4,
  },
  subtitle: {
    color: STUDIO.textSecondary,
    fontSize: 13.5,
    marginTop: 4,
    lineHeight: 19,
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: STUDIO.surface,
    borderWidth: 1,
    borderColor: STUDIO.border,
    borderRadius: STUDIO.radius.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
    ...STUDIO.webPointer,
  },
  streakNum: {
    color: STUDIO.text,
    fontSize: 15,
    fontWeight: '700',
  },
  streakLabel: {
    color: STUDIO.textMuted,
    fontSize: 12,
    fontWeight: '500',
  },

  row: { flexDirection: 'row' },
  rowCompact: { flexDirection: 'row', flexWrap: 'wrap' },
  col: { flexDirection: 'column' },

  kpiGrid: {
    gap: 12,
  },
  kpiCard: {
    flex: 1,
    minWidth: 100,
    padding: 16,
  },
  kpiValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 5,
    marginTop: 8,
  },
  kpiValue: {
    color: STUDIO.text,
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  kpiSuffix: {
    color: STUDIO.textMuted,
    fontSize: 13,
    fontWeight: '500',
  },

  progressCard: {
    padding: 18,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  progressTitle: {
    color: STUDIO.text,
    fontSize: 14,
    fontWeight: '600',
  },
  progressMeta: {
    color: STUDIO.textSecondary,
    fontSize: 12.5,
    fontWeight: '500',
  },
  phaseTickRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  tickText: {
    color: STUDIO.textMuted,
    fontSize: 11,
    fontWeight: '500',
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

  phasesGrid: {
    gap: 14,
  },
  phaseCard: {
    backgroundColor: STUDIO.surface,
    borderWidth: 1,
    borderColor: STUDIO.border,
    borderRadius: STUDIO.radius.lg,
    padding: 20,
    gap: 12,
    ...STUDIO.webPointer,
  },
  phaseCardActive: {
    borderColor: STUDIO.brandBorder,
    backgroundColor: STUDIO.surfaceElevated,
  },
  phaseCardLocked: {
    opacity: 0.62,
  },
  phaseTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  phaseTitle: {
    color: STUDIO.text,
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  phaseSummary: {
    color: STUDIO.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  phaseProgressBlock: {
    gap: 7,
    marginTop: 4,
  },
  phaseProgressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  phaseSub: {
    color: STUDIO.textSecondary,
    fontSize: 12,
    fontWeight: '500',
  },
  phasePct: {
    color: STUDIO.text,
    fontSize: 12,
    fontWeight: '600',
  },
  phaseFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: STUDIO.borderSubtle,
  },
  milestoneNote: {
    color: STUDIO.textMuted,
    fontSize: 11.5,
  },
  openLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  openLinkTxt: {
    color: STUDIO.text,
    fontSize: 12.5,
    fontWeight: '600',
  },

  quickRow: {
    gap: 12,
    marginTop: 4,
  },
  quickCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: STUDIO.surface,
    borderWidth: 1,
    borderColor: STUDIO.border,
    borderRadius: STUDIO.radius.lg,
    padding: 16,
    ...STUDIO.webPointer,
  },
  quickIconWrap: {
    width: 36,
    height: 36,
    borderRadius: STUDIO.radius.md,
    backgroundColor: STUDIO.surfaceElevated,
    borderWidth: 1,
    borderColor: STUDIO.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickTitle: {
    color: STUDIO.text,
    fontSize: 14,
    fontWeight: '600',
  },
  quickSub: {
    color: STUDIO.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },

  expiredBanner: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    right: 20,
    backgroundColor: STUDIO.surfaceElevated,
    borderRadius: STUDIO.radius.lg,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderWidth: 1,
    borderColor: STUDIO.dangerBorder,
  },
  expiredTitle: {
    color: STUDIO.danger,
    fontSize: 15,
    fontWeight: '700',
  },
  expiredSub: {
    color: STUDIO.textSecondary,
    fontSize: 12.5,
    marginTop: 2,
  },
});
