import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  onAuthStateChanged as firebaseOnAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithCredential,
  User,
  NextOrObserver,
} from 'firebase/auth';
import { doc, setDoc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../config/firebaseConfig';
import { UserProfile } from '../types';

export async function signUpWithEmail(email: string, password: string): Promise<User> {
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  await createUserProfile(credential.user.uid, email);
  return credential.user;
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const credential = await signInWithEmailAndPassword(auth, email, password);
  return credential.user;
}

/**
 * Google sign-in for web — uses Firebase's built-in popup flow.
 * Only call this when Platform.OS === 'web'.
 */
export async function signInWithGoogleWeb(): Promise<User> {
  const provider = new GoogleAuthProvider();
  const result = await signInWithPopup(auth, provider);
  if (result.user.email) {
    await createUserProfile(result.user.uid, result.user.email);
  }
  return result.user;
}

/**
 * Google sign-in for native — call after receiving tokens from expo-auth-session.
 * Pass the id_token and/or access_token from the OAuth response.
 */
export async function signInWithGoogleCredential(
  idToken: string | null,
  accessToken?: string,
): Promise<User> {
  const credential = GoogleAuthProvider.credential(idToken, accessToken);
  const result = await signInWithCredential(auth, credential);
  if (result.user.email) {
    await createUserProfile(result.user.uid, result.user.email);
  }
  return result.user;
}

export async function signOut(): Promise<void> {
  await firebaseSignOut(auth);
}

export function getCurrentUser(): User | null {
  return auth.currentUser;
}

export function onAuthStateChanged(callback: NextOrObserver<User>): () => void {
  return firebaseOnAuthStateChanged(auth, callback);
}

export async function getUserProfile(userId: string): Promise<UserProfile | null> {
  const snap = await getDoc(doc(db, 'users', userId));
  if (!snap.exists()) return null;
  return snap.data() as UserProfile;
}

export async function updateTargetWeight(userId: string, targetWeight: number): Promise<void> {
  await updateDoc(doc(db, 'users', userId), { targetWeight });
}

export async function updateUserGoals(
  userId: string,
  goals: { targetWeight?: number; stepsGoal?: number; activeCaloriesGoal?: number },
): Promise<void> {
  await updateDoc(doc(db, 'users', userId), goals as Record<string, unknown>);
}

export async function createUserProfile(userId: string, email: string): Promise<void> {
  const profile: Omit<UserProfile, 'createdAt'> & { createdAt: ReturnType<typeof serverTimestamp> } = {
    email,
    pomodoroPreference: 25,
    createdAt: serverTimestamp(),
  };
  await setDoc(doc(db, 'users', userId), profile, { merge: true });
}
