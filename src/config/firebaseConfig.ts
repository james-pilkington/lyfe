import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { Platform } from 'react-native';
import {
  initializeAuth,
  getAuth,
  getReactNativePersistence,
  browserLocalPersistence,
} from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ---------------------------------------------------------------------------
// Placeholder credentials — replace with your real Firebase project values
// from https://console.firebase.google.com > Project Settings > Your apps
// ---------------------------------------------------------------------------
const firebaseConfig = {
  apiKey: "AIzaSyA8oN4t0X4ViSFN81e_FqEDq9FK37Tayas",
  authDomain: "lyfe-74208.firebaseapp.com",
  projectId: "lyfe-74208",
  storageBucket: "lyfe-74208.firebasestorage.app",
  messagingSenderId: "912646176055",
  appId: "1:912646176055:web:e4e0a751a24bfcea446eb2",
  measurementId: "G-QKJZJMJ9NS"
};

// ---------------------------------------------------------------------------
// Google OAuth Client IDs
//
// GOOGLE_IOS_CLIENT_ID  — taken from GoogleService-Info.plist › CLIENT_ID.
//   Used by expo-auth-session on iOS. The native flow exchanges this for an
//   access_token which is then passed to GoogleAuthProvider.credential().
//
// GOOGLE_WEB_CLIENT_ID  — the "Web client (auto created by Google Service)"
//   OAuth 2.0 client from Google Cloud Console › APIs & Services › Credentials.
//   NOT the Firebase App ID (1:project:web:hash).
//   Only needed if you switch to the id_token flow on native or use
//   expo-auth-session on web (current web flow uses Firebase signInWithPopup
//   so this value is not used in production yet — leave as placeholder until
//   needed).
// ---------------------------------------------------------------------------
export const GOOGLE_IOS_CLIENT_ID =
  '912646176055-iia4e2vltosdenhb9djd58gd7of76t37.apps.googleusercontent.com';

export const GOOGLE_WEB_CLIENT_ID = 'REPLACE_WITH_WEB_OAUTH_CLIENT_ID.apps.googleusercontent.com';

// Avoid re-initialising the app on hot-reload
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// Auth — use AsyncStorage for persistence on native, browser localStorage on web
const auth =
  Platform.OS === 'web'
    ? (() => {
        const a = getAuth(app);
        a.setPersistence(browserLocalPersistence);
        return a;
      })()
    : initializeAuth(app, {
        persistence: getReactNativePersistence(AsyncStorage),
      });

const db = getFirestore(app);

export { app, auth, db };
