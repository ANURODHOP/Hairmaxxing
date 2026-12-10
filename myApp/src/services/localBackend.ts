import AsyncStorage from '@react-native-async-storage/async-storage';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import {
  analyzeHairImagesClient,
  analyzeMilestonePhotoClient,
  generateGraph,
  HairMetricsMap,
} from '../ml/localHairModel';

const OFFLINE_GUEST_KEY = '@hairmaxxing_offline_guest';
const USER_DOC_PREFIX = '@hairmaxxing_user_doc_';
const MILESTONE_PHOTOS_PREFIX = '@hairmaxxing_milestone_photos_';
const WEEKLY_SNAPSHOT_PREFIX = '@hairmaxxing_weekly_snapshot_';
const SURVEY_STORAGE_KEY = '@hair_survey_progress';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export interface LocalUserDoc {
  uid?: string;
  email?: string | null;
  name?: string | null;
  step1?: Record<string, any>;
  step3?: Record<string, any>;
  step4?: Record<string, any>;
  presentData?: HairMetricsMap | null;
  futureData?: HairMetricsMap | null;
  graphData?: number[] | null;
  lastAnalyzedAt?: number | null;
  analysisModel?: string;
  isPremium?: boolean;
  entitlement?: string;
  expiresAt?: number | null;
  platform?: string;
  planId?: string | null;
  subscriptionStatus?: string;
  subscriptionSource?: string;
  transactionId?: string;
  currentPeriodStart?: number;
  improvementMetric?: string | null;
  milestonePhotos?: Array<{
    day: number;
    imageUrls: string[];
    improvementMetric?: string;
    uploadedAt: number;
  }>;
  createdAt?: string | number;
  updatedAt?: number;
}

export async function isOfflineGuestMode(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(OFFLINE_GUEST_KEY)) === 'true';
  } catch {
    return false;
  }
}

export async function setOfflineGuestMode(enabled: boolean): Promise<void> {
  try {
    if (enabled) {
      await AsyncStorage.setItem(OFFLINE_GUEST_KEY, 'true');
    } else {
      await AsyncStorage.removeItem(OFFLINE_GUEST_KEY);
    }
  } catch {
    // non-critical
  }
}

async function getActiveContext(): Promise<{
  uid: string;
  isGuest: boolean;
  canUseFirestore: boolean;
}> {
  if (auth.currentUser?.uid) {
    return {
      uid: auth.currentUser.uid,
      isGuest: false,
      canUseFirestore: true,
    };
  }
  const guest = await isOfflineGuestMode();
  return {
    uid: 'offline_guest',
    isGuest: guest,
    canUseFirestore: false,
  };
}

async function readLocalUserDoc(uid: string): Promise<LocalUserDoc | null> {
  try {
    const raw = await AsyncStorage.getItem(`${USER_DOC_PREFIX}${uid}`);
    return raw ? (JSON.parse(raw) as LocalUserDoc) : null;
  } catch {
    return null;
  }
}

async function writeLocalUserDoc(uid: string, patch: Partial<LocalUserDoc>): Promise<LocalUserDoc> {
  const existing = (await readLocalUserDoc(uid)) || {};
  const merged: LocalUserDoc = { ...existing, ...patch, uid };
  try {
    await AsyncStorage.setItem(`${USER_DOC_PREFIX}${uid}`, JSON.stringify(merged));
  } catch {
    // non-critical
  }
  return merged;
}

function normalizeTimestamp(val: any): number | null {
  if (!val) return null;
  if (typeof val === 'number') return val;
  if (typeof val?.toMillis === 'function') return val.toMillis();
  const parsed = Date.parse(String(val));
  return Number.isFinite(parsed) ? parsed : null;
}

async function getUserDoc(uid: string, canUseFirestore: boolean): Promise<LocalUserDoc | null> {
  const localDoc = await readLocalUserDoc(uid);

  if (canUseFirestore) {
    try {
      const snap = await getDoc(doc(db, 'users', uid));
      if (snap.exists()) {
        const remote = snap.data() as LocalUserDoc;
        const normalized: LocalUserDoc = {
          ...localDoc,
          ...remote,
          lastAnalyzedAt:
            normalizeTimestamp(remote.lastAnalyzedAt) ?? localDoc?.lastAnalyzedAt ?? null,
        };
        await writeLocalUserDoc(uid, normalized);
        return normalized;
      }
    } catch (err) {
      console.warn('[localBackend] Firestore read unavailable, using offline cache:', err);
    }
  }

  return localDoc;
}

async function saveUserDoc(
  uid: string,
  canUseFirestore: boolean,
  patch: Partial<LocalUserDoc>,
): Promise<LocalUserDoc> {
  const merged = await writeLocalUserDoc(uid, patch);

  if (canUseFirestore) {
    try {
      // Strip giant data URLs from Firestore doc so Spark free-tier 1MB doc limit is never exceeded
      const firestorePatch: Record<string, any> = { ...patch };
      if (Array.isArray(firestorePatch.milestonePhotos)) {
        firestorePatch.milestonePhotos = firestorePatch.milestonePhotos.map((m) => ({
          day: m.day,
          improvementMetric: m.improvementMetric,
          uploadedAt: m.uploadedAt,
          imageCount: Array.isArray(m.imageUrls) ? m.imageUrls.length : 0,
        }));
      }
      await setDoc(doc(db, 'users', uid), firestorePatch, { merge: true });
    } catch (err) {
      console.warn('[localBackend] Firestore write queued/skipped offline:', err);
    }
  }

  return merged;
}

function adjustScores(data: { Present: HairMetricsMap; Future: HairMetricsMap }) {
  const Present = { ...data.Present };
  const Future = { ...data.Future };
  (Object.keys(Present) as Array<keyof HairMetricsMap>).forEach((key) => {
    const score = Number(Present[key]) || 5;
    Present[key] = Math.round(Math.min(Math.max(score, 3), 7) * 10) / 10;
  });
  (Object.keys(Future) as Array<keyof HairMetricsMap>).forEach((key) => {
    const base = Number(Present[key]) || 5;
    const score = Number(Future[key]) || base + 1;
    Future[key] =
      Math.round(Math.min(Math.max(score, Math.min(base + 1, 9)), 9) * 10) / 10;
  });
  return { Present, Future };
}

async function hasLocalSurvey(): Promise<boolean> {
  try {
    const raw = await AsyncStorage.getItem(SURVEY_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return Boolean(parsed?.step1?.name || parsed?.step4?.hairProblem || parsed?.step4?.hairProblems?.length);
  } catch {
    return false;
  }
}

export const localBackend = {
  async getUserStatus() {
    const { uid, canUseFirestore } = await getActiveContext();
    const userDoc = await getUserDoc(uid, canUseFirestore);
    const localSurvey = await hasLocalSurvey();

    if (!userDoc) {
      return {
        isNewUser: !localSurvey,
        hasCompletedSurvey: localSurvey,
        isSubscribed: false,
        planName: null,
        presentData: null,
        futureData: null,
        graphData: null,
      };
    }

    let isSubscribed = Boolean(userDoc.isPremium);
    if (isSubscribed && userDoc.expiresAt && Date.now() > userDoc.expiresAt) {
      isSubscribed = false;
    }

    return {
      isNewUser: false,
      hasCompletedSurvey: Boolean(userDoc.step1?.name || localSurvey),
      isSubscribed,
      planName: userDoc.planId || null,
      presentData: userDoc.presentData || null,
      futureData: userDoc.futureData || null,
      graphData: userDoc.graphData || null,
    };
  },

  async getAnalytics() {
    const { uid, canUseFirestore } = await getActiveContext();
    const userDoc = await getUserDoc(uid, canUseFirestore);

    let localMilestones: LocalUserDoc['milestonePhotos'] = [];
    try {
      const raw = await AsyncStorage.getItem(`${MILESTONE_PHOTOS_PREFIX}${uid}`);
      if (raw) localMilestones = JSON.parse(raw);
    } catch {
      // ignore
    }

    if (!userDoc) {
      return {
        present: null,
        future: null,
        graph: null,
        milestonePhotos: localMilestones || [],
        improvementMetric: null,
        lastAnalyzedAt: null,
      };
    }

    return {
      present: userDoc.presentData || null,
      future: userDoc.futureData || null,
      graph: userDoc.graphData || null,
      milestonePhotos:
        localMilestones && localMilestones.length > 0
          ? localMilestones
          : userDoc.milestonePhotos || [],
      improvementMetric: userDoc.improvementMetric || null,
      lastAnalyzedAt: normalizeTimestamp(userDoc.lastAnalyzedAt),
    };
  },

  async analyzeHair(payload: {
    frontImage: string;
    sideImage: string;
    topImage: string;
  }) {
    const { frontImage, sideImage, topImage } = payload || ({} as any);
    if (!frontImage || !sideImage || !topImage) {
      throw new Error('All 3 images required.');
    }

    const { uid, canUseFirestore } = await getActiveContext();
    const existing = await getUserDoc(uid, canUseFirestore);

    const lastAnalyzed = normalizeTimestamp(existing?.lastAnalyzedAt);
    if (lastAnalyzed && existing?.presentData && Date.now() - lastAnalyzed < SEVEN_DAYS_MS) {
      throw new Error('Please wait 7 days before next analysis (7-day limit).');
    }

    const rawResult = await analyzeHairImagesClient({
      frontImage,
      sideImage,
      topImage,
    });

    const adjusted = adjustScores({
      Present: rawResult.Present,
      Future: rawResult.Future,
    });
    const base = adjusted.Present['Overall Hair'];
    const future = adjusted.Future['Overall Hair'];
    const graph = generateGraph(base, future);

    await saveUserDoc(uid, canUseFirestore, {
      lastAnalyzedAt: Date.now(),
      presentData: adjusted.Present,
      futureData: adjusted.Future,
      graphData: graph,
      analysisModel: rawResult.modelName,
    });

    return {
      success: true,
      model: rawResult.modelName,
      data: {
        present: adjusted.Present,
        future: adjusted.Future,
        graph,
      },
    };
  },

  async updateDailyProgress(payload: {
    dayNumber: number;
    tasks: Record<string, boolean>;
    allComplete?: boolean;
  }) {
    const { dayNumber, tasks, allComplete } = payload;
    if (dayNumber == null || !tasks) {
      throw new Error('dayNumber and tasks required.');
    }

    const { uid, canUseFirestore } = await getActiveContext();
    await AsyncStorage.setItem(`day_tasks_${dayNumber}`, JSON.stringify(tasks));

    if (canUseFirestore) {
      try {
        await setDoc(
          doc(db, 'users', uid, 'dailyProgress', String(dayNumber)),
          {
            dayNumber,
            tasks: {
              washDay: !!tasks.washDay,
              scalpMassage: !!tasks.scalpMassage,
              topicalTreatment: !!tasks.topicalTreatment,
              hydration: !!tasks.hydration,
              nutrientIntake: !!tasks.nutrientIntake,
            },
            updatedAt: new Date().toISOString(),
            ...(allComplete ? { completedAt: new Date().toISOString() } : {}),
          },
          { merge: true },
        );
      } catch (err) {
        console.warn('[localBackend] Daily progress Firestore sync deferred:', err);
      }
    }

    return { success: true };
  },

  async uploadMilestonePhoto(payload: {
    imageBase64?: string;
    imagesBase64?: string[];
    currentDay: number;
    mimeType?: string;
  }) {
    const { imageBase64, imagesBase64, currentDay, mimeType = 'image/jpeg' } = payload;
    const base64List = imagesBase64?.length ? imagesBase64 : imageBase64 ? [imageBase64] : [];

    if (!base64List.length || !currentDay) {
      throw new Error('Images and currentDay required.');
    }

    const { uid, canUseFirestore } = await getActiveContext();
    const userDoc = await getUserDoc(uid, canUseFirestore);

    const imageUrls = base64List.map((item) =>
      item.startsWith('data:') ? item : `data:${mimeType};base64,${item}`,
    );

    const { improvementMetric } = await analyzeMilestonePhotoClient(
      base64List[0],
      userDoc?.presentData || null,
      Number(currentDay),
    );

    const entry = {
      day: Number(currentDay),
      imageUrls,
      improvementMetric,
      uploadedAt: Date.now(),
    };

    let existingLocal: NonNullable<LocalUserDoc['milestonePhotos']> = [];
    try {
      const raw = await AsyncStorage.getItem(`${MILESTONE_PHOTOS_PREFIX}${uid}`);
      if (raw) existingLocal = JSON.parse(raw);
    } catch {
      // ignore
    }

    const filtered = existingLocal.filter((m) => m.day !== Number(currentDay));
    const nextMilestones = [...filtered, entry];
    try {
      await AsyncStorage.setItem(`${MILESTONE_PHOTOS_PREFIX}${uid}`, JSON.stringify(nextMilestones));
      await AsyncStorage.setItem(
        `day_${currentDay}_milestone_photo`,
        JSON.stringify({ photoBase64: imageUrls[0], timestamp: new Date().toISOString() }),
      );
    } catch {
      // ignore storage quota errors on very large images
    }

    await saveUserDoc(uid, canUseFirestore, {
      improvementMetric,
      milestonePhotos: nextMilestones,
    });

    return {
      success: true,
      imageUrls,
      improvementMetric,
    };
  },

  async generateWeeklySnapshot(weekEndDayInput?: number) {
    const weekEndDay = Number(weekEndDayInput) || 7;
    const weekStartDay = Math.max(1, weekEndDay - 6);
    const { uid, canUseFirestore } = await getActiveContext();
    const userDoc = await getUserDoc(uid, canUseFirestore);

    let completedDays = 0;
    let totalTasksDone = 0;
    for (let d = weekStartDay; d <= weekEndDay; d++) {
      try {
        const raw = await AsyncStorage.getItem(`day_tasks_${d}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          const doneCount = Object.values(parsed).filter(Boolean).length;
          totalTasksDone += doneCount;
          if (doneCount >= 4) completedDays++;
        }
      } catch {
        // ignore
      }
    }

    const present = userDoc?.presentData || ({} as Partial<HairMetricsMap>);
    const future = userDoc?.futureData || ({} as Partial<HairMetricsMap>);
    const overallNow =
      typeof present['Overall Hair'] === 'number' ? present['Overall Hair'] : 5.2;
    const overallGoal =
      typeof future['Overall Hair'] === 'number' ? future['Overall Hair'] : 7.8;
    const consistencyPct = Math.round((completedDays / 7) * 100);

    const text = [
      "### 🪞 THIS WEEK'S HAIR SNAPSHOT",
      `Week ending Day ${weekEndDay} complete — you logged ${completedDays}/7 full routine days (${consistencyPct}% consistency) with ${totalTasksDone} total protocol tasks checked off.`,
      '',
      '### 📋 YOUR WEEK IN REVIEW',
      `- Completed ${completedDays} out of 7 days between Day ${weekStartDay} and Day ${weekEndDay}`,
      `- Logged ${totalTasksDone} scalp, nutrition, and topical care actions`,
      `- Baseline Overall Hair: ${overallNow.toFixed(1)}/10 -> Projected Peak: ${overallGoal.toFixed(1)}/10`,
      '',
      '### 🔗 WHAT THIS WEEK BUILT',
      'Consistent scalp massage, hydration, and topical adherence support microcirculation and reduce daily shedding volatility across the anagen phase.',
      '',
      '### 💡 YOUR CURRENT POTENTIAL',
      `Staying steady keeps you on track toward your ${overallGoal.toFixed(1)}/10 projected hair score (+${(overallGoal - overallNow).toFixed(1)} potential gain).`,
      '',
      '### 🌟 MOTIVATION MOMENT',
      'Hair follicle cycles respond to weeks of quiet consistency — every completed check-in compounds your baseline.',
      '',
      '### 🌱 ONE OPTIMISTIC CLOSING LINE',
      `Keep showing up for Day ${weekEndDay + 1} — your healthiest hair growth weeks are still ahead.`,
    ].join('\n');

    try {
      await AsyncStorage.setItem(
        `${WEEKLY_SNAPSHOT_PREFIX}${uid}_week_${weekEndDay}`,
        text,
      );
    } catch {
      // non-critical
    }

    return { success: true, text };
  },

  async demoPurchase(planId: string, transactionId?: string) {
    if (!planId) {
      throw new Error('planId is required.');
    }

    let durationMonths = 1;
    if (planId === 'weekly') durationMonths = 0.25;
    else if (planId === '3month' || planId === 'three_month') durationMonths = 3;

    const startDate = new Date();
    const expiresAt = startDate.getTime() + durationMonths * 30 * 24 * 60 * 60 * 1000;
    const { uid, canUseFirestore } = await getActiveContext();

    await saveUserDoc(uid, canUseFirestore, {
      isPremium: true,
      entitlement: 'premium',
      expiresAt,
      platform: 'demo-local',
      planId,
      subscriptionStatus: 'active',
      subscriptionSource: 'demo',
      transactionId:
        transactionId ||
        `HM-DEMO-${Math.random().toString(36).substring(2, 10).toUpperCase()}`,
      currentPeriodStart: startDate.getTime(),
      updatedAt: Date.now(),
    });

    return { success: true, message: 'Demo subscription activated.' };
  },

  async restorePurchase() {
    const { uid, canUseFirestore } = await getActiveContext();
    const data = await getUserDoc(uid, canUseFirestore);

    if (!data) {
      return {
        success: false,
        message: 'No active demo subscription found.',
        isPremium: false,
      };
    }

    let isPremium = Boolean(data.isPremium);
    if (isPremium && data.expiresAt && Date.now() > data.expiresAt) {
      isPremium = false;
      await saveUserDoc(uid, canUseFirestore, {
        isPremium: false,
        subscriptionStatus: 'expired',
        updatedAt: Date.now(),
      });
    }

    if (isPremium) {
      return {
        success: true,
        message: 'Demo subscription restored successfully.',
        isPremium: true,
      };
    }

    return {
      success: false,
      message: 'No active demo subscription found.',
      isPremium: false,
    };
  },
};
