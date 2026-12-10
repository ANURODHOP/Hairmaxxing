import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth, initializeAuth } from "firebase/auth";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from "firebase/firestore";

// Firebase Spark (free) config: Authentication + Cloud Firestore
const firebaseConfig = {
  apiKey: "AIzaSyB_wDSoSc_niTfAQnNITizhOokbMFOJnQ8",
  authDomain: "hair-maxxing-d7b54.firebaseapp.com",
  projectId: "hair-maxxing-d7b54",
  storageBucket: "hair-maxxing-d7b54.firebasestorage.app",
  messagingSenderId: "1000400594570",
  appId: "1:1000400594570:web:a79c3561739dffe677ef73"
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

// Initialize Auth with AsyncStorage Persistence on native; fall back to getAuth on web/SSR
const { getReactNativePersistence } = require("firebase/auth");
export const auth =
  Platform.OS !== "web" && typeof getReactNativePersistence === "function"
    ? initializeAuth(app, {
        persistence: getReactNativePersistence(AsyncStorage),
      })
    : getAuth(app);

// Enable Firestore persistent offline cache on browser web; safe fallback on SSR/native
let firestoreDb;
try {
  if (
    Platform.OS === "web" &&
    typeof window !== "undefined" &&
    typeof indexedDB !== "undefined"
  ) {
    firestoreDb = initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } else {
    firestoreDb = getFirestore(app);
  }
} catch {
  firestoreDb = getFirestore(app);
}

export const db = firestoreDb;
