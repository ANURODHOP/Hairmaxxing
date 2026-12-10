import React, { createContext, useState, useContext, useEffect } from 'react';
import { Platform } from 'react-native';
import { auth } from '../config/firebase';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';
import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signOut as firebaseSignOut
} from 'firebase/auth';

import { getUserStatus } from '../components/callables';
import { initializeRevenueCat, loginRevenueCatUser, logoutRevenueCatUser } from '../services/revenuecat';
import { isOfflineGuestMode, setOfflineGuestMode } from '../services/localBackend';

const AuthContext = createContext();

const USER_STATUS_CACHE_KEY = 'user_status_cache';
const GUEST_USER = {
  uid: 'offline_guest',
  displayName: 'Guest',
  email: null,
  isGuest: true,
};

async function loadCachedUserStatus(uid) {
  try {
    const raw = await AsyncStorage.getItem(`${USER_STATUS_CACHE_KEY}_${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed.data;
  } catch {
    return null;
  }
}

async function saveUserStatusCache(uid, data) {
  try {
    await AsyncStorage.setItem(
      `${USER_STATUS_CACHE_KEY}_${uid}`,
      JSON.stringify({ data, savedAt: Date.now() })
    );
  } catch {
    // non-critical
  }
}

async function clearUserStatusCache(uid) {
  try {
    await AsyncStorage.removeItem(`${USER_STATUS_CACHE_KEY}_${uid}`);
  } catch {
    // non-critical
  }
}

const CLOUD_FN_TIMEOUT_MS = 8000;

async function fetchUserStatusWithTimeout() {
  const timeoutPromise = new Promise((_, reject) =>
    setTimeout(() => reject(new Error('getUserStatus timeout')), CLOUD_FN_TIMEOUT_MS)
  );
  return Promise.race([getUserStatus(), timeoutPromise]);
}

// Google Sign-In config (native only — web uses Firebase signInWithPopup / signInWithRedirect)
if (Platform.OS !== 'web') {
  GoogleSignin.configure({
    webClientId: '1000400594570-p4fen6m80e75i5unq51kvdkj8upab5o0.apps.googleusercontent.com',
    offlineAccess: false,
  });
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isNewUser, setIsNewUser] = useState(null);
  const [hasCompletedSurvey, setHasCompletedSurvey] = useState(null);
  const [cachedUserData, setCachedUserData] = useState(null);
  const [isOfflineGuest, setIsOfflineGuest] = useState(false);

  function applyUserStatus(d) {
    setIsNewUser(d.isNewUser);
    setHasCompletedSurvey(d.hasCompletedSurvey === true);
    if (d.hasCompletedSurvey && d.presentData) {
      setCachedUserData({
        presentData: d.presentData,
        futureData: d.futureData,
        graphData: d.graphData,
      });
    } else {
      setCachedUserData(null);
    }
  }

  async function hydrateStatusForUser(uid) {
    const cached = await loadCachedUserStatus(uid);
    let isSurveyCompletedLocally = false;
    try {
      const surveyProgress = await AsyncStorage.getItem('@hair_survey_progress');
      if (surveyProgress) {
        const parsedSurvey = JSON.parse(surveyProgress);
        if (
          parsedSurvey?.step4?.hairProblem ||
          parsedSurvey?.step4?.hairProblems?.length > 0
        ) {
          isSurveyCompletedLocally = true;
        }
      }
    } catch (e) {
      console.warn('Failed to parse local survey progress', e);
    }

    if (cached) {
      if (isSurveyCompletedLocally) {
        cached.hasCompletedSurvey = true;
        cached.isNewUser = false;
      }
      applyUserStatus(cached);
      setLoading(false);
      // Background refresh
      try {
        const res = await fetchUserStatusWithTimeout();
        const d = res.data;
        if (isSurveyCompletedLocally) {
          d.hasCompletedSurvey = true;
          d.isNewUser = false;
        }
        await saveUserStatusCache(uid, d);
        applyUserStatus(d);
      } catch {
        // Offline cache already applied
      }
      return;
    }

    if (isSurveyCompletedLocally) {
      try {
        const res = await fetchUserStatusWithTimeout();
        const d = { ...res.data, hasCompletedSurvey: true, isNewUser: false };
        await saveUserStatusCache(uid, d);
        applyUserStatus(d);
      } catch {
        setIsNewUser(false);
        setHasCompletedSurvey(true);
        setCachedUserData(null);
      }
      setLoading(false);
      return;
    }

    try {
      const res = await fetchUserStatusWithTimeout();
      const d = res.data || {};
      await saveUserStatusCache(uid, d);
      applyUserStatus(d);
    } catch (e) {
      console.warn('[AuthContext] Local/remote status check fallback:', e?.message || e);
      setIsNewUser(!isSurveyCompletedLocally);
      setHasCompletedSurvey(isSurveyCompletedLocally);
      setCachedUserData(null);
    }
    setLoading(false);
  }

  useEffect(() => {
    let unsubscribeAuth = () => {};

    const setupApp = async () => {
      try {
        await initializeRevenueCat();
      } catch (error) {
        console.warn('RevenueCat initialization warning:', error);
      }

      // Resolve any pending Web Google redirect sign-in on reload
      if (Platform.OS === 'web') {
        try {
          await getRedirectResult(auth);
        } catch (err) {
          console.warn('Web redirect sign-in check:', err?.code || err?.message);
        }
      }

      unsubscribeAuth = onAuthStateChanged(auth, async (currentUser) => {
        if (currentUser) {
          await setOfflineGuestMode(false);
          setIsOfflineGuest(false);
          setUser(currentUser);

          try {
            await loginRevenueCatUser(currentUser.uid);
          } catch (error) {
            console.warn('RevenueCat login warning:', error);
          }

          await hydrateStatusForUser(currentUser.uid);
          return;
        }

        // No Firebase user: check if Offline Guest Mode was enabled
        const guestEnabled = await isOfflineGuestMode();
        if (guestEnabled) {
          setIsOfflineGuest(true);
          setUser(GUEST_USER);
          await hydrateStatusForUser(GUEST_USER.uid);
          return;
        }

        try {
          await logoutRevenueCatUser();
        } catch (error) {
          console.warn('RevenueCat logout warning:', error);
        }

        setIsOfflineGuest(false);
        setUser(null);
        setIsNewUser(null);
        setHasCompletedSurvey(null);
        setCachedUserData(null);
        setLoading(false);
      });
    };

    setupApp().catch((err) => {
      console.error('[AuthContext] setupApp unhandled error:', err);
      setLoading(false);
    });

    const fallbackTimer = setTimeout(() => {
      setLoading((prev) => {
        if (prev) {
          console.warn('[AuthContext] Global safety timeout triggered! Forcing unblock.');
          setIsNewUser((prevNew) => (prevNew === null ? false : prevNew));
          setHasCompletedSurvey((prevSurv) => (prevSurv === null ? true : prevSurv));
          return false;
        }
        return prev;
      });
    }, 10000);

    return () => {
      unsubscribeAuth();
      clearTimeout(fallbackTimer);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Google Login (Web: popup -> redirect fallback; Native: GoogleSignin)
  const loginWithGoogle = async () => {
    try {
      if (Platform.OS === 'web') {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        try {
          await signInWithPopup(auth, provider);
          return { ok: true };
        } catch (popupErr) {
          if (
            popupErr?.code === 'auth/popup-blocked' ||
            popupErr?.code === 'auth/operation-not-supported-in-this-environment'
          ) {
            await signInWithRedirect(auth, provider);
            return { ok: true, redirected: true };
          }
          throw popupErr;
        }
      }

      await GoogleSignin.hasPlayServices();
      const userInfo = await GoogleSignin.signIn();
      const idToken = userInfo.data?.idToken ?? userInfo.idToken;

      if (!idToken) {
        throw new Error('Google ID Token not found');
      }

      const googleCredential = GoogleAuthProvider.credential(idToken);
      await signInWithCredential(auth, googleCredential);
      return { ok: true };
    } catch (error) {
      console.log('Google Login Error:', error);

      if (error?.code === statusCodes.SIGN_IN_CANCELLED || error?.code === 'auth/popup-closed-by-user') {
        return { ok: false, error: 'Sign-in was cancelled.' };
      }
      if (error?.code === 'auth/unauthorized-domain') {
        return {
          ok: false,
          error: 'This domain is not authorized in Firebase Auth. Use "Continue Offline" to use all features locally.',
        };
      }
      if (error?.code === 'auth/network-request-failed') {
        return {
          ok: false,
          error: 'No internet connection. Use "Continue Offline" below.',
        };
      }
      return {
        ok: false,
        error: error?.message || 'Google sign-in failed. You can also Continue Offline.',
      };
    }
  };

  // Offline / Guest Mode fallback
  const continueOffline = async () => {
    await setOfflineGuestMode(true);
    setIsOfflineGuest(true);
    setUser(GUEST_USER);
    await hydrateStatusForUser(GUEST_USER.uid);
    return true;
  };

  // Logout (clears Firebase session and/or Offline Guest session)
  const logout = async () => {
    try {
      const currentUid = user?.uid;
      if (Platform.OS !== 'web' && !isOfflineGuest) {
        await GoogleSignin.signOut().catch(() => {});
      }
      if (auth.currentUser) {
        await firebaseSignOut(auth);
      }
      await setOfflineGuestMode(false);
      if (currentUid) {
        await clearUserStatusCache(currentUid);
      }
      setIsOfflineGuest(false);
      setUser(null);
      setIsNewUser(null);
      setHasCompletedSurvey(null);
      setCachedUserData(null);
    } catch (e) {
      console.log('Logout Error:', e);
    }
  };

  const refreshUserStatus = async () => {
    if (!user?.uid) return;
    try {
      const res = await fetchUserStatusWithTimeout();
      const d = res.data;
      await saveUserStatusCache(user.uid, d);
      applyUserStatus(d);
    } catch (error) {
      console.warn('[AuthContext] refreshUserStatus error:', error?.message || error);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isNewUser,
        hasCompletedSurvey,
        cachedUserData,
        isOfflineGuest,
        loginWithGoogle,
        continueOffline,
        logout,
        refreshUserStatus,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
