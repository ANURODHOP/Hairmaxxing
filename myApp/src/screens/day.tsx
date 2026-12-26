import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Animated,
  Platform,
  TouchableOpacity,
  Modal,
  Alert,
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { uploadMilestonePhoto } from '../components/callables';
import { FONTS, STUDIO } from '../theme/tokens';
import AppShell from '../components/AppShell';
import {
  Badge,
  Card,
  ProgressBar,
  RingProgress,
  SectionLabel,
  StudioButton,
} from '../components/ui/Primitives';

const MILESTONE_DAYS = [7, 14, 21, 28];
const TOTAL_DAYS = 30;
const isMilestone = (d: number) => MILESTONE_DAYS.includes(d);

type StatusType = 'completed' | 'current' | 'locked';

function getMonthInfo(day: number): { month: number; phase: string } {
  if (day <= 30) return { month: 1, phase: 'Foundation Phase' };
  if (day <= 60) return { month: 2, phase: 'Growth Phase' };
  if (day <= 90) return { month: 3, phase: 'Consolidation Phase' };
  return { month: Math.ceil(day / 30), phase: 'Continued Protocol' };
}

const nodeStatus = (d: number, totalDays: number): StatusType => {
  if (d < totalDays) return 'completed';
  if (d === totalDays) return 'current';
  return 'locked';
};

const MilestoneGateModal: React.FC<{
  visible: boolean;
  day: number;
  onDismiss: () => void;
}> = ({ visible, day, onDismiss }) => {
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const opacAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.timing(opacAnim, { toValue: 1, duration: 220, useNativeDriver: true }).start();
    } else {
      opacAnim.setValue(0);
    }
  }, [visible, opacAnim]);

  const handleUpload = async () => {
    if (Platform.OS !== 'web') {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Please allow photo access to continue.');
        return;
      }
    }

    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: Platform.OS !== 'web',
      quality: 0.7,
      base64: true,
    });

    const asset = res.assets?.[0];
    const imagePayload = asset?.base64 || asset?.uri;
    if (res.canceled || !imagePayload) return;

    setUploading(true);
    try {
      const callRes = await uploadMilestonePhoto({
        imageBase64: imagePayload,
        currentDay: day,
        mimeType: asset?.mimeType ?? 'image/jpeg',
      });
      const metric = (callRes as any).data?.improvementMetric ?? `Day ${day} photo saved.`;
      setResult(metric);
    } catch (e: any) {
      const msg = e?.message || 'Could not upload photo. Please try again.';
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.alert(`Upload Failed: ${msg}`);
        onDismiss();
      } else {
        Alert.alert('Upload Failed', msg, [{ text: 'Continue Anyway', onPress: onDismiss }]);
      }
    } finally {
      setUploading(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent>
      <View style={mgStyles.overlay}>
        <Animated.View style={[mgStyles.card, { opacity: opacAnim }]}>
          <View style={mgStyles.iconWrap}>
            <Ionicons name="camera-outline" size={24} color={STUDIO.brandBright} />
          </View>
          <Text style={mgStyles.title}>Milestone Check-In · Day {day}</Text>
          <Text style={mgStyles.desc}>
            Upload a progress photo to record Week {Math.ceil(day / 7)} metrics before opening
            today&apos;s checklist.
          </Text>

          {result ? (
            <>
              <View style={mgStyles.metricBox}>
                <SectionLabel style={{ color: STUDIO.brandBright, marginBottom: 6 }}>
                  Recorded Insight
                </SectionLabel>
                <Text style={mgStyles.metricText}>{result}</Text>
              </View>
              <StudioButton label="Continue to Tasks →" variant="copper" onPress={onDismiss} fullWidth />
            </>
          ) : (
            <StudioButton
              label="Upload Progress Photo"
              variant="copper"
              icon="cloud-upload-outline"
              iconPosition="left"
              onPress={handleUpload}
              loading={uploading}
              fullWidth
            />
          )}

          <StudioButton label="Skip for now" variant="ghost" onPress={onDismiss} style={{ marginTop: 6 }} />
        </Animated.View>
      </View>
    </Modal>
  );
};

export default function DayProgressScreen() {
  const params = useLocalSearchParams<{ days?: string }>();
  const totalDays = Math.max(1, Math.min(parseInt(params.days ?? '1', 10) || 1, 30));
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width >= STUDIO.layout.desktopBreakpoint;
  const isTiny = width < STUDIO.layout.compactBreakpoint;

  const { month, phase } = getMonthInfo(totalDays);
  const completedDays = Math.max(0, totalDays - 1);
  const pct = Math.min(Math.round((totalDays / TOTAL_DAYS) * 100), 100);
  const [gateVisible, setGateVisible] = useState(isMilestone(totalDays));

  // Responsive grid calculation — guarantees 0 horizontal overflow down to 320px
  const cols = isDesktop ? 6 : 5;
  const gap = isTiny ? 6 : 10;
  const horizontalPad = isDesktop ? 72 : isTiny ? 24 : 32;
  const availableW = Math.max(
    260,
    Math.min(STUDIO.layout.maxContentWidth, width - (isDesktop ? STUDIO.layout.sidebarWidth : 0) - horizontalPad)
  );
  const tileWidth = Math.floor((availableW - gap * (cols - 1)) / cols);

  const handleNodePress = useCallback(
    (day: number) => {
      const status = nodeStatus(day, totalDays);
      if (status === 'locked') {
        const msg = `Complete Day ${day - 1} first to unlock this day.`;
        if (Platform.OS === 'web' && typeof window !== 'undefined') {
          window.alert(`Locked: ${msg}`);
        } else {
          Alert.alert('Locked', msg);
        }
        return;
      }
      const isEditable = day === totalDays;
      router.push({
        pathname: '/DailyTask',
        params: { day: String(day), isEditable: String(isEditable) },
      });
    },
    [totalDays, router]
  );

  const daysList = Array.from({ length: TOTAL_DAYS }, (_, i) => i + 1);

  return (
    <AppShell activeTab="journey" hideMobileNav>
      <MilestoneGateModal
        visible={gateVisible}
        day={totalDays}
        onDismiss={() => setGateVisible(false)}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollOuter,
          isTiny && styles.scrollOuterTiny,
          isDesktop && styles.scrollOuterDesktop,
        ]}
      >
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={10}>
              <Ionicons name="arrow-back" size={18} color={STUDIO.text} />
            </TouchableOpacity>
            <View style={{ flex: 1, minWidth: 0 }}>
              <SectionLabel>{phase}</SectionLabel>
              <Text style={[styles.title, isTiny && { fontSize: 22 }]} numberOfLines={1}>
                {isTiny ? `Month ${month}` : `Month ${month} Schedule`}
              </Text>
            </View>
            <Badge label={`D${totalDays} / 30`} tone="brand" />
          </View>

          {/* Cream Editorial Summary Card */}
          <Card variant="cream" style={styles.summaryCard}>
            <View style={styles.summaryTop}>
              <View style={{ flex: 1, minWidth: 140 }}>
                <SectionLabel onCream>Month Completion</SectionLabel>
                <Text style={styles.summaryHeadline}>
                  {completedDays} logged · {TOTAL_DAYS - totalDays} remaining
                </Text>
                <Text style={styles.summarySub}>
                  Milestone photo check-ins occur on Days 7, 14, 21 &amp; 28.
                </Text>
              </View>
              <RingProgress
                percent={pct}
                size={isTiny ? 56 : 66}
                strokeWidth={5}
                color={STUDIO.brand}
                trackColor="rgba(26,22,19,0.12)"
              >
                <Text style={[styles.ringPctCream, STUDIO.tabular]}>{pct}%</Text>
              </RingProgress>
            </View>
            <ProgressBar
              percent={pct}
              color={STUDIO.brand}
              height={5}
              trackColor="rgba(26,22,19,0.10)"
            />
          </Card>

          {/* Responsive 30-Day Grid */}
          <View style={[styles.grid, { gap }]}>
            {daysList.map((day) => {
              const status = nodeStatus(day, totalDays);
              const mile = isMilestone(day);
              const isComp = status === 'completed';
              const isCur = status === 'current';
              const isLock = status === 'locked';

              return (
                <TouchableOpacity
                  key={day}
                  testID={`day-node-${day}`}
                  onPress={() => handleNodePress(day)}
                  activeOpacity={0.82}
                  style={[
                    styles.dayTile,
                    { width: tileWidth, minHeight: isTiny ? 56 : 74 },
                    isComp && styles.dayTileDone,
                    isCur && styles.dayTileCurrent,
                    isLock && styles.dayTileLocked,
                    isTiny && { paddingVertical: 8, paddingHorizontal: 6 },
                  ]}
                >
                  <View style={styles.dayTopRow}>
                    <Text
                      style={[
                        styles.dayNum,
                        STUDIO.tabular,
                        isTiny && { fontSize: 14 },
                        isComp && { color: STUDIO.positive },
                        isCur && { color: STUDIO.inkOnCream },
                        isLock && { color: STUDIO.textMuted },
                      ]}
                    >
                      {day}
                    </Text>
                    {isComp ? (
                      <Ionicons name="checkmark-circle" size={isTiny ? 12 : 14} color={STUDIO.positive} />
                    ) : mile ? (
                      <Ionicons
                        name="camera-outline"
                        size={isTiny ? 11 : 13}
                        color={isCur ? STUDIO.brandDeep : STUDIO.textMuted}
                      />
                    ) : isLock && !isTiny ? (
                      <Ionicons name="lock-closed-outline" size={11} color={STUDIO.textMuted} />
                    ) : null}
                  </View>

                  <Text
                    style={[
                      styles.dayTag,
                      isTiny && { fontSize: 9 },
                      isComp && { color: STUDIO.textSecondary },
                      isCur && { color: STUDIO.brandDeep, fontWeight: '700' },
                      isLock && { color: STUDIO.textMuted },
                    ]}
                    numberOfLines={1}
                  >
                    {isCur ? 'Today' : mile ? (isTiny ? 'Photo' : 'Check-in') : isComp ? 'Done' : isTiny ? '—' : 'Locked'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Legend */}
          <View style={styles.legend}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: STUDIO.positive }]} />
              <Text style={styles.legendTxt}>Completed</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: STUDIO.cream }]} />
              <Text style={styles.legendTxt}>Today</Text>
            </View>
            <View style={styles.legendItem}>
              <Ionicons name="camera-outline" size={13} color={STUDIO.brandBright} />
              <Text style={styles.legendTxt}>Milestone Photo</Text>
            </View>
          </View>

          {/* Direct Today CTA */}
          <View style={styles.ctaRow}>
            <StudioButton
              label={`Open Day ${totalDays} Checklist`}
              variant="copper"
              icon="arrow-forward"
              onPress={() => handleNodePress(totalDays)}
              fullWidth={width < 520}
              style={width >= 520 ? { minWidth: 240 } : undefined}
            />
          </View>
        </View>
      </ScrollView>
    </AppShell>
  );
}

const mgStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 9, 8, 0.82)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 18,
  },
  card: {
    backgroundColor: STUDIO.surface,
    borderRadius: STUDIO.radius.xl,
    padding: 24,
    width: '100%',
    maxWidth: 420,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: STUDIO.borderStrong,
  },
  iconWrap: {
    width: 54,
    height: 54,
    borderRadius: STUDIO.radius.lg,
    backgroundColor: STUDIO.brandSoft,
    borderWidth: 1,
    borderColor: STUDIO.brandBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    color: STUDIO.text,
    fontFamily: FONTS.serif,
    fontSize: 22,
    fontWeight: '500',
    marginBottom: 8,
    textAlign: 'center',
  },
  desc: {
    color: STUDIO.textSecondary,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 20,
  },
  metricBox: {
    backgroundColor: STUDIO.surfaceElevated,
    borderRadius: STUDIO.radius.md,
    padding: 14,
    marginBottom: 16,
    width: '100%',
    borderWidth: 1,
    borderColor: STUDIO.brandBorder,
  },
  metricText: {
    color: STUDIO.text,
    fontSize: 13.5,
    lineHeight: 19,
  },
});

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
    fontSize: 26,
    fontWeight: '500',
    letterSpacing: -0.4,
    marginTop: 1,
  },

  summaryCard: {
    padding: 18,
    gap: 14,
  },
  summaryTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 14,
  },
  summaryHeadline: {
    color: STUDIO.inkOnCream,
    fontFamily: FONTS.serif,
    fontSize: 20,
    fontWeight: '500',
    marginTop: 4,
  },
  summarySub: {
    color: STUDIO.mutedOnCream,
    fontSize: 12,
    marginTop: 3,
    lineHeight: 17,
  },
  ringPctCream: {
    color: STUDIO.inkOnCream,
    fontSize: 13,
    fontWeight: '700',
  },

  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
  },
  dayTile: {
    backgroundColor: STUDIO.surface,
    borderWidth: 1,
    borderColor: STUDIO.border,
    borderRadius: STUDIO.radius.md,
    paddingVertical: 11,
    paddingHorizontal: 10,
    justifyContent: 'space-between',
    ...STUDIO.webPointer,
  },
  dayTileDone: {
    backgroundColor: STUDIO.positiveSoft,
    borderColor: STUDIO.positiveBorder,
  },
  dayTileCurrent: {
    backgroundColor: STUDIO.cream,
    borderColor: STUDIO.cream,
  },
  dayTileLocked: {
    opacity: 0.56,
  },
  dayTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 2,
  },
  dayNum: {
    fontSize: 16,
    fontWeight: '700',
  },
  dayTag: {
    fontSize: 10.5,
    fontWeight: '600',
    marginTop: 4,
  },

  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: STUDIO.borderSubtle,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendTxt: {
    color: STUDIO.textSecondary,
    fontSize: 12,
    fontWeight: '500',
  },
  ctaRow: {
    alignItems: 'flex-end',
  },
});
