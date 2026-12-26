import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Animated,
  Platform,
  Alert,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';

import { uploadMilestonePhoto } from '../components/callables';
import {
  useNotifications,
  registerForPushNotificationsAsync,
} from '../hooks/useNotifications';
import CameraModal from '../components/CameraModal';
import {
  saveTasksToLocal,
  loadTasksFromLocal,
  enqueueDayForSync,
  syncPendingDays,
} from '../utils/offlineSync';
import {
  getWashDayInfoText,
  getWashDayButtonText,
  TaskState,
  TaskDef,
  getTasksForDay,
  areRequiredTasksCompleted,
  getProblemsLabel,
} from '../utils/taskScheduling';
import { FONTS, STUDIO } from '../theme/tokens';
import AppShell from '../components/AppShell';
import {
  Badge,
  Card,
  LoadingState,
  ProgressBar,
  RingProgress,
  SectionLabel,
  StudioButton,
} from '../components/ui/Primitives';

const MILESTONE_DAYS = [7, 14, 21, 28];
const isMilestone = (day: number) => MILESTONE_DAYS.includes(day);
const SURVEY_STORAGE_KEY = '@hair_survey_progress';

const DEFAULT_TASKS: TaskState = {
  washDay: false,
  scalpMassage: false,
  topicalTreatment: false,
  hydration: false,
  nutrientIntake: false,
  weeklyPhotoUpload: false,
};

const TASK_ICON_FALLBACK: Record<string, keyof typeof Ionicons.glyphMap> = {
  washDay: 'sparkles-outline',
  scalpMassage: 'hand-left-outline',
  topicalTreatment: 'water-outline',
  hydration: 'beaker-outline',
  nutrientIntake: 'medkit-outline',
  weeklyPhotoUpload: 'camera-outline',
};

function getTaskIcon(task: TaskDef): keyof typeof Ionicons.glyphMap {
  if (task.icon) return task.icon as keyof typeof Ionicons.glyphMap;
  return TASK_ICON_FALLBACK[task.key] || 'ellipse-outline';
}

const TaskRow: React.FC<{
  task: TaskDef;
  done: boolean;
  onToggle: () => void;
  onSpecialAction?: () => void;
  isEditable: boolean;
  isSpecialTask?: boolean;
  isLast: boolean;
  washDayInfoText?: string;
  washDayBtnText?: string;
}> = ({
  task,
  done,
  onToggle,
  onSpecialAction,
  isEditable,
  isSpecialTask = false,
  isLast,
  washDayInfoText,
  washDayBtnText,
}) => {
  const isWashDay = task.key === 'washDay';
  const isWeeklyPhoto = task.key === 'weeklyPhotoUpload';
  const iconName = getTaskIcon(task);

  const handlePress = () => {
    if (!isEditable) return;
    if (isSpecialTask && onSpecialAction) onSpecialAction();
    else onToggle();
  };

  return (
    <View
      style={[
        styles.taskRowWrap,
        !isLast && styles.taskRowBorder,
        done && styles.taskRowDoneBg,
        !isEditable && styles.taskRowMuted,
      ]}
    >
      <TouchableOpacity
        onPress={!isSpecialTask ? handlePress : undefined}
        activeOpacity={isEditable && !isSpecialTask ? 0.78 : 1}
        disabled={!isEditable || isSpecialTask}
        style={styles.taskMainRow}
      >
        <View style={[styles.taskIconBox, done && styles.taskIconBoxDone]}>
          <Ionicons
            name={iconName}
            size={19}
            color={done ? STUDIO.positive : isEditable ? STUDIO.brandBright : STUDIO.textMuted}
          />
        </View>

        <View style={styles.taskTextWrap}>
          <Text style={[styles.taskTitle, done && styles.taskTitleDone]}>{task.title}</Text>
          <Text style={styles.taskSubtitle}>{task.subtitle}</Text>
          {isWashDay && isEditable && washDayInfoText ? (
            <View style={styles.infoChip}>
              <Ionicons name="time-outline" size={12} color={STUDIO.brandBright} />
              <Text style={styles.infoChipText}>{washDayInfoText}</Text>
            </View>
          ) : null}
        </View>

        {!isSpecialTask ? (
          <View style={styles.checkboxHit}>
            <View
              style={[
                styles.checkbox,
                done && styles.checkboxDone,
                !isEditable && styles.checkboxDisabled,
              ]}
            >
              {done ? <Ionicons name="checkmark" size={15} color="#11100E" /> : null}
            </View>
          </View>
        ) : null}
      </TouchableOpacity>

      {isSpecialTask && isEditable ? (
        <View style={styles.specialBtnWrap}>
          <StudioButton
            label={
              done
                ? 'Completed'
                : isWashDay
                  ? washDayBtnText ?? 'I washed my scalp today'
                  : isWeeklyPhoto
                    ? 'Take Progress Photo'
                    : 'Continue'
            }
            icon={done ? 'checkmark' : isWeeklyPhoto ? 'camera-outline' : 'arrow-forward'}
            iconPosition="left"
            variant={done ? 'secondary' : 'copper'}
            disabled={done}
            onPress={handlePress}
            fullWidth
          />
        </View>
      ) : null}

      {isSpecialTask && !isEditable && done ? (
        <View style={{ paddingLeft: 54, marginTop: 8 }}>
          <Badge label="Completed" tone="positive" icon="checkmark" />
        </View>
      ) : null}
    </View>
  );
};

const DayCompleteNotice: React.FC<{
  visible: boolean;
  isMilestoneDay: boolean;
  currentDay: number;
  onDismiss: () => void;
}> = ({ visible, isMilestoneDay, currentDay, onDismiss }) => {
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.timing(opacity, { toValue: 1, duration: 220, useNativeDriver: true }).start();
    } else {
      opacity.setValue(0);
    }
  }, [visible, opacity]);

  if (!visible) return null;

  if (isMilestoneDay) {
    return (
      <Animated.View style={[styles.modalBackdrop, { opacity }]}>
        <Card variant="cream" style={styles.milestoneCompleteCard}>
          <View style={styles.milestoneIconWrap}>
            <Ionicons name="ribbon" size={26} color={STUDIO.brand} />
          </View>
          <Text style={styles.modalTitle}>Milestone Complete</Text>
          <Text style={styles.modalSub}>
            Day {currentDay} finished. Your consistency and weekly photo check-in are recorded.
          </Text>
          <StudioButton label="Continue" variant="copper" onPress={onDismiss} fullWidth />
        </Card>
      </Animated.View>
    );
  }

  return (
    <Animated.View style={[styles.toastBanner, { opacity }]}>
      <Ionicons name="checkmark-circle" size={18} color={STUDIO.positive} />
      <Text style={styles.toastText}>Day {currentDay} complete — logged to your streak.</Text>
      <TouchableOpacity onPress={onDismiss} hitSlop={10}>
        <Ionicons name="close" size={18} color={STUDIO.textMuted} />
      </TouchableOpacity>
    </Animated.View>
  );
};

export default function DailyTaskScreen() {
  const params = useLocalSearchParams<{ day?: string; isEditable?: string }>();
  const currentDay = Math.max(1, parseInt(params.day ?? '1', 10) || 1);
  const isEditable = params.isEditable !== 'false';
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width >= STUDIO.layout.desktopBreakpoint;
  const isTiny = width < STUDIO.layout.compactBreakpoint;

  const [tasks, setTasks] = useState<TaskState>({ ...DEFAULT_TASKS });
  const [isLoadingProgress, setIsLoadingProgress] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [dayComplete, setDayComplete] = useState(false);
  const [milestoneUploading, setMilestoneUploading] = useState(false);
  const [milestoneResult, setMilestoneResult] = useState<string | null>(null);
  const [milestoneAlreadyDone, setMilestoneAlreadyDone] = useState(false);
  const [hairProblems, setHairProblems] = useState<string[]>([]);

  const [cameraVisible, setCameraVisible] = useState(false);
  const [cameraCaptureType, setCameraCaptureType] = useState<'weekly' | 'milestone'>('weekly');
  const [currentMilestoneAngle, setCurrentMilestoneAngle] = useState<number>(0);
  const [milestoneBase64Strings, setMilestoneBase64Strings] = useState<string[]>([]);
  const [weeklyPhotoUploading, setWeeklyPhotoUploading] = useState(false);

  const pendingSyncRef = useRef<TaskState | null>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { scheduleTaskReminder, cancelAllReminders } = useNotifications();
  const isMilestoneDay = isMilestone(currentDay);
  const taskList = getTasksForDay(currentDay, hairProblems);

  const completedCount = taskList.filter((t) => tasks[t.key]).length;
  const totalCount = taskList.length;
  const allDone = completedCount === totalCount && totalCount > 0;
  const progressPct = totalCount > 0 ? (completedCount / totalCount) * 100 : 0;

  useEffect(() => {
    registerForPushNotificationsAsync();
  }, []);

  useEffect(() => {
    const load = async () => {
      try {
        const surveyRaw = await AsyncStorage.getItem(SURVEY_STORAGE_KEY);
        if (surveyRaw) {
          const survey = JSON.parse(surveyRaw);
          const problems: string[] =
            survey?.step4?.hairProblems ??
            (survey?.step4?.hairProblem ? [survey.step4.hairProblem] : []);
          setHairProblems(problems);
        }

        const localTasks = await loadTasksFromLocal(currentDay);
        if (localTasks) {
          setTasks(localTasks);
          if (Object.values(localTasks).every(Boolean)) setDayComplete(true);
        }
        if (isMilestoneDay) {
          const stored = await AsyncStorage.getItem(`day_${currentDay}_milestone_photo_result`);
          if (stored) {
            setMilestoneAlreadyDone(true);
            setMilestoneResult(stored);
          }
        }
      } catch (e) {
        console.warn('Load err:', e);
      } finally {
        setIsLoadingProgress(false);
      }
    };
    load();
  }, [currentDay, isMilestoneDay]);

  useEffect(() => {
    if (allDone) return;
    scheduleTaskReminder({ remainingTasks: totalCount - completedCount, delaySeconds: 1800 });
    return () => {
      cancelAllReminders();
    };
  }, []);

  const saveProgress = useCallback(
    async (taskState: TaskState) => {
      try {
        await saveTasksToLocal(currentDay, taskState);
        await enqueueDayForSync(currentDay);
        syncPendingDays();
        pendingSyncRef.current = null;
        if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      } catch {
        pendingSyncRef.current = taskState;
      }
    },
    [currentDay]
  );

  const handleUploadError = (e: any, context: string) => {
    console.error(`${context} err:`, e);
    const msg = 'Could not process the photo right now. Please try again.';
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.alert(`Upload Failed: ${msg}`);
    } else {
      Alert.alert('Upload Failed', msg);
    }
  };

  const handleCameraCapture = useCallback(
    async (_photoUri: string, base64String: string | undefined) => {
      if (!base64String) {
        Alert.alert('Error', 'Could not process image.');
        setCameraVisible(false);
        return;
      }

      if (cameraCaptureType === 'weekly') {
        setCameraVisible(false);
        setWeeklyPhotoUploading(true);
        try {
          const result = await uploadMilestonePhoto({
            imageBase64: base64String,
            currentDay,
            mimeType: 'image/jpeg',
          });
          const metric = (result as any).data?.improvementMetric ?? 'Weekly photo saved.';
          await AsyncStorage.setItem(`day_${currentDay}_weekly_photo_result`, metric);
          const newTasks = { ...tasks, weeklyPhotoUpload: true };
          setTasks(newTasks);
          const nowAllDone = areRequiredTasksCompleted(currentDay, newTasks, hairProblems);
          await saveProgress(newTasks);
          if (nowAllDone) {
            setDayComplete(true);
            await cancelAllReminders();
          }
        } catch (e) {
          handleUploadError(e, 'Weekly photo');
        } finally {
          setWeeklyPhotoUploading(false);
        }
        return;
      }

      const newBase64Array = [...milestoneBase64Strings, base64String];
      setMilestoneBase64Strings(newBase64Array);

      if (newBase64Array.length < 3) {
        setCurrentMilestoneAngle(newBase64Array.length);
        return;
      }

      setCameraVisible(false);
      setMilestoneUploading(true);

      try {
        const result = await uploadMilestonePhoto({
          imagesBase64: newBase64Array,
          currentDay,
          mimeType: 'image/jpeg',
        });

        const bestMetric = (result as any).data?.improvementMetric ?? 'All milestone photos saved.';
        await AsyncStorage.setItem(`day_${currentDay}_milestone_photo_result`, bestMetric);
        setMilestoneResult(bestMetric);
        setMilestoneAlreadyDone(true);

        const newTasks = { ...tasks, weeklyPhotoUpload: true };
        setTasks(newTasks);
        const nowAllDone = areRequiredTasksCompleted(currentDay, newTasks, hairProblems);
        await saveProgress(newTasks);
        if (nowAllDone) {
          setDayComplete(true);
          await cancelAllReminders();
        }
      } catch (e) {
        handleUploadError(e, 'Milestone photos');
      } finally {
        setMilestoneUploading(false);
        setMilestoneBase64Strings([]);
        setCurrentMilestoneAngle(0);
      }
    },
    [cameraCaptureType, currentDay, tasks, milestoneBase64Strings, hairProblems, saveProgress, cancelAllReminders]
  );

  const toggleTask = useCallback(
    async (key: keyof TaskState) => {
      if (!isEditable) return;
      const newTasks = { ...tasks, [key]: !tasks[key] };
      setTasks(newTasks);
      const nowAllDone = areRequiredTasksCompleted(currentDay, newTasks, hairProblems);
      setIsSaving(true);
      await saveProgress(newTasks);
      setIsSaving(false);
      if (nowAllDone) {
        setDayComplete(true);
        await cancelAllReminders();
      }
    },
    [tasks, hairProblems, saveProgress, cancelAllReminders, isEditable, currentDay]
  );

  const handleWashDayPress = useCallback(async () => {
    if (!isEditable) return;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (window.confirm(`${getWashDayButtonText()}\n\nMark scalp washing as complete for today?`)) {
        toggleTask('washDay');
      }
      return;
    }
    Alert.alert(getWashDayButtonText(), 'Mark scalp washing as complete for today?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Confirm', onPress: () => toggleTask('washDay') },
    ]);
  }, [toggleTask, isEditable]);

  const handleWeeklyPhotoPress = useCallback(async () => {
    if (!isEditable) return;
    if (Platform.OS === 'web') {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.7,
        base64: true,
      });
      const asset = res.assets?.[0];
      const payload = asset?.base64 || asset?.uri;
      if (!res.canceled && payload) {
        setWeeklyPhotoUploading(true);
        try {
          const result = await uploadMilestonePhoto({
            imageBase64: payload,
            currentDay,
            mimeType: asset?.mimeType ?? 'image/jpeg',
          });
          const metric = (result as any).data?.improvementMetric ?? 'Weekly photo saved.';
          await AsyncStorage.setItem(`day_${currentDay}_weekly_photo_result`, metric);
          const newTasks = { ...tasks, weeklyPhotoUpload: true };
          setTasks(newTasks);
          const nowAllDone = areRequiredTasksCompleted(currentDay, newTasks, hairProblems);
          await saveProgress(newTasks);
          if (nowAllDone) {
            setDayComplete(true);
            await cancelAllReminders();
          }
        } catch (e) {
          handleUploadError(e, 'Weekly photo');
        } finally {
          setWeeklyPhotoUploading(false);
        }
      }
      return;
    }
    setCameraCaptureType('weekly');
    setCameraVisible(true);
  }, [isEditable, currentDay, tasks, hairProblems, saveProgress, cancelAllReminders]);

  const handleMilestoneUpload = async () => {
    setCameraCaptureType('milestone');
    setMilestoneBase64Strings([]);
    setCurrentMilestoneAngle(0);
    setCameraVisible(true);
  };

  useEffect(() => {
    const timer = retryTimerRef.current;
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, []);

  const milestoneLabels = ['Front View (1/3)', 'Right Side View (2/3)', 'Top of Head (3/3)'];

  return (
    <AppShell activeTab="journey" hideMobileNav>
      <CameraModal
        visible={cameraVisible}
        type={cameraCaptureType === 'milestone' && currentMilestoneAngle === 2 ? 'top' : 'front'}
        onClose={() => {
          setCameraVisible(false);
          setMilestoneBase64Strings([]);
          setCurrentMilestoneAngle(0);
        }}
        onCapture={handleCameraCapture}
        instructionLabel={
          cameraCaptureType === 'milestone' ? milestoneLabels[currentMilestoneAngle] : undefined
        }
      />

      <DayCompleteNotice
        visible={dayComplete}
        isMilestoneDay={isMilestoneDay}
        currentDay={currentDay}
        onDismiss={() => setDayComplete(false)}
      />

      {isLoadingProgress ? (
        <LoadingState label="Loading routine…" />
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
            {/* Header */}
            <View style={styles.header}>
              <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={10}>
                <Ionicons name="arrow-back" size={18} color={STUDIO.text} />
              </TouchableOpacity>
              <View style={{ flex: 1, minWidth: 0 }}>
                <SectionLabel>{isEditable ? "Today's Protocol" : 'Archive · View Only'}</SectionLabel>
                <Text style={styles.headerDay}>Day {currentDay}</Text>
              </View>
            </View>

            {/* Cream Editorial Progress Card */}
            <Card variant="cream" style={styles.progressSummary}>
              <View style={styles.summaryTopRow}>
                <View style={{ flex: 1, minWidth: 140, gap: 6 }}>
                  <View style={styles.badgeRow}>
                    <Badge
                      label={allDone ? 'Complete' : 'In Progress'}
                      tone={allDone ? 'positive' : 'brand'}
                    />
                    {hairProblems.length > 0 && !hairProblems.includes('none') ? (
                      <Badge label={getProblemsLabel(hairProblems)} tone="neutral" />
                    ) : null}
                  </View>
                  <Text style={styles.creamHeadline}>
                    {completedCount} of {totalCount} done
                  </Text>
                  <Text style={styles.creamSub}>
                    {allDone
                      ? 'Today’s ritual is logged.'
                      : `${totalCount - completedCount} action${totalCount - completedCount === 1 ? '' : 's'} remaining for streak credit.`}
                  </Text>
                </View>

                <View style={{ alignItems: 'center', gap: 6 }}>
                  <RingProgress
                    percent={progressPct}
                    size={isTiny ? 58 : 68}
                    strokeWidth={5}
                    color={allDone ? STUDIO.positive : STUDIO.brand}
                    trackColor="rgba(26,22,19,0.12)"
                  >
                    <Text style={[styles.ringLabelCream, STUDIO.tabular]}>
                      {Math.round(progressPct)}%
                    </Text>
                  </RingProgress>
                  {isSaving || weeklyPhotoUploading || milestoneUploading ? (
                    <ActivityIndicator size="small" color={STUDIO.brand} />
                  ) : null}
                </View>
              </View>
              <ProgressBar
                percent={progressPct}
                color={allDone ? STUDIO.positive : STUDIO.brand}
                height={5}
                trackColor="rgba(26,22,19,0.10)"
              />
            </Card>

            {!isEditable ? (
              <View style={styles.readOnlyBanner}>
                <Ionicons name="eye-outline" size={16} color={STUDIO.textSecondary} />
                <Text style={styles.readOnlyText}>
                  This day is completed and locked in read-only mode.
                </Text>
              </View>
            ) : null}

            {/* Checklist Card */}
            <Card padded={false} style={styles.checklistCard}>
              {taskList.map((task, idx) => {
                const isWashDayTask = task.key === 'washDay';
                const isWeeklyPhotoTask = task.key === 'weeklyPhotoUpload';
                return (
                  <TaskRow
                    key={task.key}
                    task={task}
                    done={!!tasks[task.key]}
                    onToggle={() => toggleTask(task.key)}
                    onSpecialAction={
                      isWashDayTask
                        ? handleWashDayPress
                        : isWeeklyPhotoTask
                          ? handleWeeklyPhotoPress
                          : undefined
                    }
                    isEditable={isEditable}
                    isSpecialTask={isWashDayTask || isWeeklyPhotoTask}
                    isLast={idx === taskList.length - 1}
                    washDayInfoText={isWashDayTask ? getWashDayInfoText() : undefined}
                    washDayBtnText={isWashDayTask ? getWashDayButtonText() : undefined}
                  />
                );
              })}
            </Card>

            {allDone && !dayComplete ? (
              <View style={styles.allDoneStrip}>
                <Ionicons name="checkmark-circle" size={18} color={STUDIO.positive} />
                <Text style={styles.allDoneText}>
                  All protocol tasks completed for Day {currentDay}.
                </Text>
              </View>
            ) : null}

            {/* Milestone Check-In */}
            {isMilestoneDay ? (
              <Card variant="copper" style={styles.milestoneCard}>
                <View style={styles.milestoneHeader}>
                  <View style={styles.milestoneTitleRow}>
                    <Ionicons name="camera-outline" size={17} color={STUDIO.brandBright} />
                    <SectionLabel style={{ color: STUDIO.brandBright }}>
                      Milestone Check-In
                    </SectionLabel>
                  </View>
                  <Badge label={`Day ${currentDay}`} tone="brand" />
                </View>
                <Text style={styles.milestoneDesc}>
                  Capture three standardized angles (front, side, top) so local analysis can track
                  week-over-week shifts accurately.
                </Text>

                {milestoneResult ? (
                  <View style={styles.insightBox}>
                    <SectionLabel style={{ color: STUDIO.brandBright, marginBottom: 6 }}>
                      Progress Metric
                    </SectionLabel>
                    <Text style={styles.insightText}>{milestoneResult}</Text>
                  </View>
                ) : null}

                {!milestoneAlreadyDone ? (
                  <StudioButton
                    label="Take 3 Progress Photos"
                    variant="copper"
                    icon="camera-outline"
                    iconPosition="left"
                    loading={milestoneUploading}
                    onPress={handleMilestoneUpload}
                    fullWidth
                  />
                ) : (
                  <Badge label="All 3 photos uploaded" tone="positive" icon="checkmark" />
                )}
              </Card>
            ) : null}

            {isMilestoneDay && allDone ? (
              <StudioButton
                label="Weekly Progress Review"
                icon="document-text-outline"
                iconPosition="left"
                variant="secondary"
                onPress={() =>
                  router.push({
                    pathname: '/WeeklySnapshot',
                    params: { weekEndDay: String(currentDay) },
                  })
                }
                fullWidth
              />
            ) : null}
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
    paddingBottom: 44,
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
    maxWidth: 780,
    alignSelf: 'center',
    gap: 16,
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
  headerDay: {
    color: STUDIO.text,
    fontFamily: FONTS.serif,
    fontSize: 28,
    fontWeight: '500',
    letterSpacing: -0.4,
    marginTop: 1,
  },

  progressSummary: {
    padding: 18,
    gap: 14,
  },
  summaryTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  creamHeadline: {
    color: STUDIO.inkOnCream,
    fontFamily: FONTS.serif,
    fontSize: 24,
    fontWeight: '600',
    marginTop: 2,
  },
  creamSub: {
    color: STUDIO.mutedOnCream,
    fontSize: 12.5,
    lineHeight: 17,
  },
  ringLabelCream: {
    color: STUDIO.inkOnCream,
    fontSize: 13,
    fontWeight: '700',
  },

  readOnlyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: STUDIO.surface,
    borderWidth: 1,
    borderColor: STUDIO.border,
    borderRadius: STUDIO.radius.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  readOnlyText: {
    color: STUDIO.textSecondary,
    fontSize: 13,
    flex: 1,
  },

  checklistCard: {
    overflow: 'hidden',
  },
  taskRowWrap: {
    paddingHorizontal: 16,
    paddingVertical: 15,
  },
  taskRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: STUDIO.borderSubtle,
  },
  taskRowDoneBg: {
    backgroundColor: 'rgba(107, 165, 150, 0.05)',
  },
  taskRowMuted: {
    opacity: 0.65,
  },
  taskMainRow: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    ...STUDIO.webPointer,
  },
  taskIconBox: {
    width: 40,
    height: 40,
    borderRadius: STUDIO.radius.md,
    backgroundColor: STUDIO.brandSoft,
    borderWidth: 1,
    borderColor: STUDIO.brandBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskIconBoxDone: {
    backgroundColor: STUDIO.positiveSoft,
    borderColor: STUDIO.positiveBorder,
  },
  taskTextWrap: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  taskTitle: {
    color: STUDIO.text,
    fontSize: 14.5,
    fontWeight: '600',
  },
  taskTitleDone: {
    color: STUDIO.textSecondary,
    textDecorationLine: 'line-through',
  },
  taskSubtitle: {
    color: STUDIO.textMuted,
    fontSize: 12.5,
    lineHeight: 17,
  },
  checkboxHit: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: STUDIO.radius.sm,
    borderWidth: 1.5,
    borderColor: STUDIO.borderStrong,
    backgroundColor: STUDIO.surfaceInset,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxDone: {
    backgroundColor: STUDIO.positive,
    borderColor: STUDIO.positive,
  },
  checkboxDisabled: {
    opacity: 0.5,
  },
  infoChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    marginTop: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: STUDIO.radius.pill,
    backgroundColor: STUDIO.brandSoft,
    borderWidth: 1,
    borderColor: STUDIO.brandBorder,
  },
  infoChipText: {
    color: STUDIO.brandBright,
    fontSize: 11,
    fontWeight: '600',
  },
  specialBtnWrap: {
    marginTop: 12,
    paddingLeft: 53,
  },

  allDoneStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: STUDIO.positiveSoft,
    borderWidth: 1,
    borderColor: STUDIO.positiveBorder,
    borderRadius: STUDIO.radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  allDoneText: {
    color: STUDIO.text,
    fontSize: 13.5,
    fontWeight: '600',
    flex: 1,
  },

  milestoneCard: {
    gap: 14,
  },
  milestoneHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  milestoneTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  milestoneDesc: {
    color: STUDIO.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  insightBox: {
    backgroundColor: STUDIO.surface,
    borderWidth: 1,
    borderColor: STUDIO.border,
    borderRadius: STUDIO.radius.md,
    padding: 14,
  },
  insightText: {
    color: STUDIO.text,
    fontSize: 13.5,
    lineHeight: 19,
  },

  modalBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(10,9,8,0.82)',
    zIndex: 100,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 18,
  },
  milestoneCompleteCard: {
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
    padding: 26,
  },
  milestoneIconWrap: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: 'rgba(212,138,90,0.16)',
    borderWidth: 1,
    borderColor: STUDIO.brandBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  modalTitle: {
    color: STUDIO.inkOnCream,
    fontFamily: FONTS.serif,
    fontSize: 25,
    fontWeight: '500',
    marginBottom: 8,
    textAlign: 'center',
  },
  modalSub: {
    color: STUDIO.mutedOnCream,
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  toastBanner: {
    position: 'absolute',
    bottom: 20,
    left: 16,
    right: 16,
    maxWidth: 520,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: STUDIO.surfaceElevated,
    borderWidth: 1,
    borderColor: STUDIO.positiveBorder,
    borderRadius: STUDIO.radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    zIndex: 60,
  },
  toastText: {
    color: STUDIO.text,
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
});
