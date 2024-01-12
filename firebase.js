import { initializeApp } from 'firebase/app';
import { getAuth, initializeAuth, getReactNativePersistence } from "firebase/auth";
import ReactNativeAsyncStorage from '@react-native-async-storage/async-storage';

export const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_API_F_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_API_F_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_API_F_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_API_F_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_API_F_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_API_F_APP_ID,
  measurementId: process.env.EXPO_PUBLIC_API_F_MEASUREMENT_ID
};

export const Firebase = initializeApp(firebaseConfig);
export const auth = initializeAuth(Firebase, {
  persistence: getReactNativePersistence(ReactNativeAsyncStorage)
});
