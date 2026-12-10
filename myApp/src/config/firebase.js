import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth, initializeAuth } from "firebase/auth";
import { Platform } from "react-native";
// Import AsyncStorage
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getFirestore } from "firebase/firestore";

// Your Firebase Config
const firebaseConfig = {
  apiKey: "AIzaSyB_wDSoSc_niTfAQnNITizhOokbMFOJnQ8",
  authDomain: "hair-maxxing-d7b54.firebaseapp.com",
  projectId: "hair-maxxing-d7b54",
  storageBucket: "hair-maxxing-d7b54.firebasestorage.app",
  messagingSenderId: "1000400594570",
  appId: "1:1000400594570:web:a79c3561739dffe677ef73"
};

// Initialize Firebase App
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

// Initialize Auth with AsyncStorage Persistence on native; fall back to getAuth on web/SSR
const { getReactNativePersistence } = require("firebase/auth");
export const auth =
  Platform.OS !== "web" && typeof getReactNativePersistence === "function"
    ? initializeAuth(app, {
        persistence: getReactNativePersistence(AsyncStorage),
      })
    : getAuth(app);

export const db = getFirestore(app);