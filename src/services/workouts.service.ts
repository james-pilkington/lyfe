import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  Timestamp,
  Unsubscribe,
} from 'firebase/firestore';
import { db } from '../config/firebaseConfig';
import { Workout, WorkoutType } from '../types';

const workoutsCol = (userId: string) => collection(db, 'users', userId, 'workouts');

export async function addWorkout(
  userId: string,
  workout: Omit<Workout, 'id'>,
): Promise<string> {
  const ref = await addDoc(workoutsCol(userId), workout);
  return ref.id;
}

export async function updateWorkout(
  userId: string,
  workoutId: string,
  updates: Partial<Omit<Workout, 'id'>>,
): Promise<void> {
  await updateDoc(
    doc(db, 'users', userId, 'workouts', workoutId),
    updates as Record<string, unknown>,
  );
}

export async function deleteWorkout(userId: string, workoutId: string): Promise<void> {
  await deleteDoc(doc(db, 'users', userId, 'workouts', workoutId));
}

export async function getWorkoutById(userId: string, workoutId: string): Promise<Workout | null> {
  const snap = await getDoc(doc(db, 'users', userId, 'workouts', workoutId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() } as Workout;
}

export async function getWorkouts(userId: string): Promise<Workout[]> {
  const q = query(workoutsCol(userId), orderBy('date', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Workout));
}

export async function getWorkoutsByType(
  userId: string,
  type: WorkoutType,
): Promise<Workout[]> {
  const q = query(workoutsCol(userId), where('type', '==', type), orderBy('date', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Workout));
}

/**
 * Check whether a workout of the given type was logged on a specific calendar day.
 * Used by smart habits to auto-complete linked_workout habits.
 */
export async function didWorkoutOccurOnDate(
  userId: string,
  type: WorkoutType,
  date: Date,
): Promise<boolean> {
  const startOfDay = new Date(date);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(date);
  endOfDay.setHours(23, 59, 59, 999);

  const q = query(
    workoutsCol(userId),
    where('type', '==', type),
    where('date', '>=', Timestamp.fromDate(startOfDay)),
    where('date', '<=', Timestamp.fromDate(endOfDay)),
  );
  const snap = await getDocs(q);
  return !snap.empty;
}

export async function getWorkoutsForDate(
  userId: string,
  date: Date,
): Promise<Workout[]> {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const end = new Date(date);
  end.setHours(23, 59, 59, 999);
  const q = query(
    workoutsCol(userId),
    where('date', '>=', Timestamp.fromDate(start)),
    where('date', '<=', Timestamp.fromDate(end)),
    orderBy('date', 'asc'),
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Workout));
}

export async function getWorkoutsForWeek(
  userId: string,
  weekStart: Date,
): Promise<Workout[]> {
  const start = new Date(weekStart);
  start.setHours(0, 0, 0, 0);
  const end = new Date(weekStart);
  end.setDate(end.getDate() + 6);
  end.setHours(23, 59, 59, 999);

  const q = query(
    workoutsCol(userId),
    where('date', '>=', Timestamp.fromDate(start)),
    where('date', '<=', Timestamp.fromDate(end)),
    orderBy('date', 'asc'),
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Workout));
}

/**
 * Fetches the most recent workouts (any type), then filters for strength client-side.
 * Avoids the composite index requirement of where('type') + orderBy('date').
 */
export async function getRecentStrengthWorkouts(userId: string, limitCount = 60): Promise<Workout[]> {
  const q = query(workoutsCol(userId), orderBy('date', 'desc'), limit(limitCount));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() } as Workout))
    .filter((w) => w.type === 'strength');
}

export function subscribeToWorkouts(
  userId: string,
  callback: (workouts: Workout[]) => void,
): Unsubscribe {
  const q = query(workoutsCol(userId), orderBy('date', 'desc'));
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Workout)));
  });
}
