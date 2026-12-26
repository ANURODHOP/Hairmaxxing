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
import { STUDIO } from '../theme/tokens';
import AppShell from '../components/AppShell';
import {
  Badge,
  Card,
  ProgressBar,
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

// ─── Milestone Gate Modal ─────────────────────────────────────────────────────
interface MilestoneGateProps {
  visible: boolean;
  day: number;
  onDismiss: () => void;
}

const MilestoneGateModal: React.FC<MilestoneGateProps> = ({ visible, day, onDismiss }) => {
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
            <Ionicons name="camera-outline" size={24} color={STUDIO.brand} />
          </View>
          <Text style={mgStyles.title}>Milestone Check-In · Day {day}</Text>
          <Text style={mgStyles.desc}>
            Upload a progress photo to record Week {Math.ceil(day / 7)} metrics before opening
            today&apos;s checklist.
          </Text>

          {result ? (
            <>
              <View style={mgStyles.metricBox}>
                <SectionLabel style={{ color: STUDIO.brand, marginBottom: 6 }}>
                  Recorded Insight
                </SectionLabel>
                <Text style={mgStyles.metricText}>{result}</Text>
              </View>
              <StudioButton
                label="Continue to Tasks →"
                onPress={onDismiss}
                fullWidth
              />
            </>
          ) : (
            <StudioButton
              label="Upload Progress Photo"
              icon="cloud-upload-outline"
              iconPosition="left"
              onPress={handleUpload}
              loading={uploading}
              fullWidth
            />
          )}

          <StudioButton
            label="Skip for now"
            variant="ghost"
            onPress={onDismiss}
            style={{ marginTop: 8 }}
          />
        </Animated.View>
      </View>
    </Modal>
  );
};

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function DayProgressScreen() {
  const params = useLocalSearchParams<{ days?: string }>();
  const totalDays = Math.max(1, Math.min(parseInt(params.days ?? '1', 10) || 1, 30));
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width >= STUDIO.layout.desktopBreakpoint;
  const isTablet = width >= STUDIO.layout.tabletBreakpoint && !isDesktop;

  const { month, phase } = getMonthInfo(totalDays);
  const completedDays = Math.max(0, totalDays - 1);
  const pct = Math.min(Math.round((totalDays / TOTAL_DAYS) * 100), 100);
  const [gateVisible, setGateVisible] = useState(isMilestone(totalDays));

  const cols = isDesktop || isTablet ? 6 : 5;
  const tileBasis = cols === 6 ? '15.6%' : '18.2%';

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
        contentContainerStyle={[styles.scrollOuter, isDesktop && styles.scrollOuterDesktop]}
      >
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity
              onPress={() => router.back()}
              style={styles.backBtn}
              hitSlop={10}
            >
              <Ionicons name="arrow-back" size={18} color={STUDIO.textSecondary} />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <SectionLabel>{phase}</SectionLabel>
              <Text style={styles.title}>Month {month} Schedule</Text>
            </View>
            <Badge label={`Day ${totalDays} / 30`} tone="brand" />
          </View>

          {/* Summary Progress Bar */}
          <Card style={styles.summaryCard}>
            <View style={styles.summaryTop}>
              <View>
                <Text style={styles.summaryLabel}>Month Completion</Text>
                <Text style={styles.summarySub}>
                  {completedDays} completed · 1 active · {TOTAL_DAYS - totalDays} upcoming
                </Text>
              </View>
              <Text style={[styles.summaryPct, STUDIO.tabular]}>{pct}%</Text>
            </View>
            <ProgressBar
              percent={pct}
              color={STUDIO.brand}
              height={4}
              trackColor={STUDIO.borderSubtle}
            />
          </Card>

          {/* 30-Day Grid */}
          <View style={styles.grid}>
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
                  activeOpacity={0.8}
                  style={[
                    styles.dayTile,
                    { width: tileBasis, flexGrow: 1 },
                    isComp && styles.dayTileDone,
                    isCur && styles.dayTileCurrent,
                    isLock && styles.dayTileLocked,
                  ]}
                >
                  <View style={styles.dayTopRow}>
                    <Text
                      style={[
                        styles.dayNum,
                        STUDIO.tabular,
                        isComp && { color: STUDIO.positive },
                        isCur && { color: STUDIO.brand },
                        isLock && { color: STUDIO.textMuted },
                      ]}
                    >
                      {day}
                    </Text>
                    {isComp ? (
                      <Ionicons name="checkmark-circle" size={14} color={STUDIO.positive} />
                    ) : mile ? (
                      <Ionicons
                        name="camera-outline"
                        size={13}
                        color={isCur ? STUDIO.brand : STUDIO.textMuted}
                      />
                    ) : isLock ? (
                      <Ionicons name="lock-closed-outline" size={11} color={STUDIO.textMuted} />
                    ) : null}
                  </View>

                  <Text
                    style={[
                      styles.dayTag,
                      isComp && { color: STUDIO.textSecondary },
                      isCur && { color: STUDIO.brand },
                      isLock && { color: STUDIO.textMuted },
                    ]}
                    numberOfLines={1}
                  >
                    {isCur ? 'Today' : mile ? 'Check-in' : isComp ? 'Logged' : 'Locked'}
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
              <View
                style={[
                  styles.legendDot,
                  { borderWidth: 1.5, borderColor: STUDIO.brand, backgroundColor: STUDIO.brandSoft },
                ]}
              />
              <Text style={styles.legendTxt}>Current Day</Text>
            </View>
            <View style={styles.legendItem}>
              <Ionicons name="camera-outline" size={13} color={STUDIO.textSecondary} />
              <Text style={styles.legendTxt}>Milestone Photo (D7, 14, 21, 28)</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: STUDIO.border }]} />
              <Text style={styles.legendTxt}>Locked</Text>
            </View>
          </View>

          {/* Direct Today CTA */}
          <View style={styles.ctaRow}>
            <StudioButton
              label={`Open Day ${totalDays} Checklist`}
              icon="arrow-forward"
              onPress={() => handleNodePress(totalDays)}
              style={{ minWidth: 220 }}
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
    backgroundColor: 'rgba(0, 0, 0, 0.78)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  card: {
    backgroundColor: STUDIO.surface,
    borderRadius: STUDIO.radius.xl,
    padding: 26,
    width: '100%',
    maxWidth: 420,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: STUDIO.borderStrong,
  },
  iconWrap: {
    width: 50,
    height: 50,
    borderRadius: STUDIO.radius.lg,
    backgroundColor: STUDIO.brandSoft,
    borderWidth: 1,
    borderColor: STUDIO.brandBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    color: STUDIO.text,
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.4,
    marginBottom: 8,
    textAlign: 'center',
  },
  desc: {
    color: STUDIO.textSecondary,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 22,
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
    letterSpacing: -0.4,
    marginTop: 2,
  },

  summaryCard: {
    padding: 18,
    gap: 12,
  },
  summaryTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    color: STUDIO.text,
    fontSize: 14,
    fontWeight: '600',
  },
  summarySub: {
    color: STUDIO.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  summaryPct: {
    color: STUDIO.brand,
    fontSize: 18,
    fontWeight: '700',
  },

  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  dayTile: {
    backgroundColor: STUDIO.surface,
    borderWidth: 1,
    borderColor: STUDIO.border,
    borderRadius: STUDIO.radius.md,
    paddingVertical: 12,
    paddingHorizontal: 10,
    minHeight: 68,
    justifyContent: 'space-between',
    ...STUDIO.webPointer,
  },
  dayTileDone: {
    backgroundColor: STUDIO.positiveSoft,
    borderColor: STUDIO.positiveBorder,
  },
  dayTileCurrent: {
    backgroundColor: STUDIO.surfaceElevated,
    borderColor: STUDIO.brand,
    borderWidth: 1.5,
  },
  dayTileLocked: {
    opacity: 0.52,
  },
  dayTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dayNum: {
    fontSize: 16,
    fontWeight: '700',
  },
  dayTag: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 6,
  },

  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: STUDIO.borderSubtle,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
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
