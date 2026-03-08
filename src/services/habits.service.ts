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
  onSnapshot,
  Timestamp,
  Unsubscribe,
} from 'firebase/firestore';
import { db } from '../config/firebaseConfig';
import { Habit, HabitLog, WorkoutType } from '../types';
import { didWorkoutOccurOnDate } from './workouts.service';

// ---------------------------------------------------------------------------
// Habits
// ---------------------------------------------------------------------------
const habitsCol = (userId: string) => collection(db, 'users', userId, 'habits');

export async function addHabit(
  userId: string,
  habit: Omit<Habit, 'id'>,
): Promise<string> {
  const ref = await addDoc(habitsCol(userId), habit);
  return ref.id;
}

export async function updateHabit(
  userId: string,
  habitId: string,
  updates: Partial<Omit<Habit, 'id'>>,
): Promise<void> {
  await updateDoc(
    doc(db, 'users', userId, 'habits', habitId),
    updates as Record<string, unknown>,
  );
}

export async function deleteHabit(userId: string, habitId: string): Promise<void> {
  await deleteDoc(doc(db, 'users', userId, 'habits', habitId));
}

export async function getHabits(userId: string): Promise<Habit[]> {
  const q = query(habitsCol(userId), orderBy('createdAt', 'asc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Habit));
}

export function subscribeToHabits(
  userId: string,
  callback: (habits: Habit[]) => void,
): Unsubscribe {
  const q = query(habitsCol(userId), orderBy('createdAt', 'asc'));
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Habit)));
  });
}

// ---------------------------------------------------------------------------
// Habit Logs
// ---------------------------------------------------------------------------
const habitLogsCol = (userId: string) => collection(db, 'users', userId, 'habit_logs');

export async function logHabitCompletion(
  userId: string,
  habitId: string,
  date: Date,
  completed: boolean,
): Promise<string> {
  const startOfDay = new Date(date);
  startOfDay.setHours(0, 0, 0, 0);

  // Check for an existing log on this day to upsert instead of duplicate
  const existing = await getHabitLogForDate(userId, habitId, startOfDay);
  if (existing) {
    await updateDoc(doc(db, 'users', userId, 'habit_logs', existing.id), { completed });
    return existing.id;
  }

  const log: Omit<HabitLog, 'id'> = {
    habitId,
    date: Timestamp.fromDate(startOfDay),
    completed,
  };
  const ref = await addDoc(habitLogsCol(userId), log);
  return ref.id;
}

export async function getHabitLogForDate(
  userId: string,
  habitId: string,
  date: Date,
): Promise<HabitLog | null> {
  const startOfDay = new Date(date);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(date);
  endOfDay.setHours(23, 59, 59, 999);

  const q = query(
    habitLogsCol(userId),
    where('habitId', '==', habitId),
    where('date', '>=', Timestamp.fromDate(startOfDay)),
    where('date', '<=', Timestamp.fromDate(endOfDay)),
  );
  const snap = await getDocs(q);
  if (snap.empty) return null;
  const d = snap.docs[0];
  return { id: d.id, ...d.data() } as HabitLog;
}

export async function getHabitLogsForWeek(
  userId: string,
  weekStart: Date,
): Promise<HabitLog[]> {
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 6);
  weekEnd.setHours(23, 59, 59, 999);

  const q = query(
    habitLogsCol(userId),
    where('date', '>=', Timestamp.fromDate(weekStart)),
    where('date', '<=', Timestamp.fromDate(weekEnd)),
    orderBy('date', 'asc'),
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as HabitLog));
}

/**
 * Resolve whether a habit is "completed" for the given date.
 * - boolean habits: reads the habit_logs subcollection.
 * - linked_workout habits: checks the workouts subcollection for that day.
 */
export async function resolveHabitCompletionForDate(
  userId: string,
  habit: Habit,
  date: Date,
): Promise<boolean> {
  if (habit.type === 'linked_workout' && habit.linkedWorkoutType) {
    return didWorkoutOccurOnDate(userId, habit.linkedWorkoutType as WorkoutType, date);
  }
  const log = await getHabitLogForDate(userId, habit.id, date);
  return log?.completed ?? false;
}

export function subscribeToHabitLogs(
  userId: string,
  callback: (logs: HabitLog[]) => void,
): Unsubscribe {
  return onSnapshot(habitLogsCol(userId), (snap) => {
    callback(snap.docs.map((d) => ({ id: d.id, ...d.data() } as HabitLog)));
  });
}
