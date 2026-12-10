import { localBackend } from "./localBackend";

/**
 * Self-contained client-side API adapter.
 * All routes run locally via localBackend (trained ONNX/TS model + Firestore offline cache + AsyncStorage)
 * with zero separate backend server dependency.
 */
export const api = {
  // User
  getUserStatus: () => localBackend.getUserStatus(),
  getAnalytics: () => localBackend.getAnalytics(),

  // Analysis (local HairMaxxing-LocalNet-v1 model)
  analyzeHair: (data) => localBackend.analyzeHair(data),
  generateWeeklySnapshot: (weekEndDay) => localBackend.generateWeeklySnapshot(weekEndDay),

  // Progress
  updateDailyProgress: (data) => localBackend.updateDailyProgress(data),

  // Photo (local offline-capable storage + local CV/ML evaluation)
  uploadMilestonePhoto: (data) => localBackend.uploadMilestonePhoto(data),

  // Subscription
  demoPurchase: (planId, transactionId) => localBackend.demoPurchase(planId, transactionId),
  restorePurchase: () => localBackend.restorePurchase(),
};
