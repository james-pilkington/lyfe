/**
 * Type augmentation for firebase/auth.
 *
 * `getReactNativePersistence` is exported at runtime via the `react-native`
 * export condition in @firebase/auth, but TypeScript always matches the
 * top-level `types` condition first, so it won't find it there. This
 * declaration makes the function available to the TS compiler so we can import
 * it cleanly without ts-ignore.
 */
import type AsyncStorage from '@react-native-async-storage/async-storage';
import type { Persistence } from 'firebase/auth';

declare module 'firebase/auth' {
  export function getReactNativePersistence(
    storage: typeof AsyncStorage,
  ): Persistence;
}
