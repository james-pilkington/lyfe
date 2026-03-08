import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  getDocs,
  query,
  orderBy,
  where,
  onSnapshot,
  Timestamp,
  Unsubscribe,
} from 'firebase/firestore';
import { db } from '../config/firebaseConfig';
import { HealthMetric, FoodLog } from '../types';

const metricsCol = (userId: string) => collection(db, 'users', userId, 'health_metrics');

export async function addHealthMetric(
  userId: string,
  metric: Omit<HealthMetric, 'id'>,
): Promise<string> {
  const ref = await addDoc(metricsCol(userId), metric);
  return ref.id;
}

export async function updateHealthMetric(
  userId: string,
  metricId: string,
  updates: Partial<Omit<HealthMetric, 'id'>>,
): Promise<void> {
  await updateDoc(
    doc(db, 'users', userId, 'health_metrics', metricId),
    updates as Record<string, unknown>,
  );
}

export async function deleteHealthMetric(userId: string, metricId: string): Promise<void> {
  await deleteDoc(doc(db, 'users', userId, 'health_metrics', metricId));
}

export async function getHealthMetricById(
  userId: string,
  metricId: string,
): Promise<HealthMetric | null> {
  const snap = await getDoc(doc(db, 'users', userId, 'health_metrics', metricId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() } as HealthMetric;
}

export async function getHealthMetrics(userId: string): Promise<HealthMetric[]> {
  const q = query(metricsCol(userId), orderBy('date', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as HealthMetric));
}

export async function getHealthMetricsInRange(
  userId: string,
  from: Date,
  to: Date,
): Promise<HealthMetric[]> {
  const q = query(
    metricsCol(userId),
    where('date', '>=', Timestamp.fromDate(from)),
    where('date', '<=', Timestamp.fromDate(to)),
    orderBy('date', 'asc'),
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as HealthMetric));
}

export async function getMetricForDate(
  userId: string,
  date: Date,
): Promise<HealthMetric | null> {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const end = new Date(date);
  end.setHours(23, 59, 59, 999);
  const q = query(
    metricsCol(userId),
    where('date', '>=', Timestamp.fromDate(start)),
    where('date', '<=', Timestamp.fromDate(end)),
  );
  const snap = await getDocs(q);
  if (snap.empty) return null;
  return { id: snap.docs[0].id, ...snap.docs[0].data() } as HealthMetric;
}

export async function logWeight(
  userId: string,
  date: Date,
  weight: number,
): Promise<void> {
  const startOfDay = new Date(date);
  startOfDay.setHours(0, 0, 0, 0);
  const existing = await getMetricForDate(userId, date);
  if (existing) {
    await updateDoc(doc(db, 'users', userId, 'health_metrics', existing.id), { weight });
  } else {
    await addDoc(metricsCol(userId), { date: Timestamp.fromDate(startOfDay), weight });
  }
}

export async function logFood(
  userId: string,
  date: Date,
  foodLog: FoodLog,
): Promise<void> {
  const startOfDay = new Date(date);
  startOfDay.setHours(0, 0, 0, 0);
  const existing = await getMetricForDate(userId, date);
  if (existing) {
    await updateDoc(doc(db, 'users', userId, 'health_metrics', existing.id), { foodLog });
  } else {
    await addDoc(metricsCol(userId), { date: Timestamp.fromDate(startOfDay), weight: 0, foodLog });
  }
}

export async function logSteps(
  userId: string,
  date: Date,
  steps: number,
  activeCalories: number,
): Promise<void> {
  const startOfDay = new Date(date);
  startOfDay.setHours(0, 0, 0, 0);
  const existing = await getMetricForDate(userId, date);
  if (existing) {
    await updateDoc(doc(db, 'users', userId, 'health_metrics', existing.id), { steps, activeCalories });
  } else {
    await addDoc(metricsCol(userId), { date: Timestamp.fromDate(startOfDay), weight: 0, steps, activeCalories });
  }
}

export async function logFoodForDate(
  userId: string,
  metricId: string,
  foodLog: FoodLog,
): Promise<void> {
  await updateDoc(doc(db, 'users', userId, 'health_metrics', metricId), { foodLog });
}

export function subscribeToHealthMetrics(
  userId: string,
  callback: (metrics: HealthMetric[]) => void,
): Unsubscribe {
  const q = query(metricsCol(userId), orderBy('date', 'desc'));
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map((d) => ({ id: d.id, ...d.data() } as HealthMetric)));
  });
}
