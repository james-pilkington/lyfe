/**
 * DataContext — single shared subscription layer.
 *
 * All real-time Firestore listeners live here so they start once on login
 * and stay alive while the user navigates between tabs.  Screens read from
 * context instead of opening their own subscriptions, eliminating duplicate
 * reads and the tab-switch loading flash.
 *
 * Completed tasks are NOT subscribed in real-time — they are fetched in pages
 * on demand so a large history (100 + completed tasks) never impacts startup.
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  collection,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  startAfter,
  where,
  DocumentSnapshot,
  Timestamp,
} from 'firebase/firestore';
import { db } from '../config/firebaseConfig';
import { useAuth } from './AuthContext';
import {
  Task,
  Habit,
  HabitLog,
  StickyNote,
  DrawingStroke,
  WorkLink,
  LinkSection,
  Workout,
  HealthMetric,
} from '../types';

// ── Constants ─────────────────────────────────────────────────────────────────

const COMPLETED_PAGE = 25;
const HABIT_LOG_DAYS = 60;   // days of habit logs kept live
const WORKOUT_DAYS   = 30;   // days of workouts kept live for HomeScreen
const METRICS_LIMIT  = 30;   // most-recent health metric docs

// ── Types ─────────────────────────────────────────────────────────────────────

export interface DataContextValue {
  // Active (todo) tasks — real-time, always small
  activeTasks: Task[];
  tasksLoading: boolean;

  // Completed tasks — paginated on demand
  completedTasks: Task[];
  completedLoading: boolean;
  hasMoreCompleted: boolean;
  loadMoreCompleted: () => Promise<void>;
  resetCompleted: () => void;

  // Habits + logs
  habits: Habit[];
  habitsLoading: boolean;
  habitLogs: HabitLog[];   // last HABIT_LOG_DAYS days, real-time

  // Whiteboard
  notes: StickyNote[];
  strokes: DrawingStroke[];

  // Links
  links: WorkLink[];
  linkSections: LinkSection[];
  linksLoading: boolean;

  // Home-screen extras
  recentWorkouts: Workout[];          // last WORKOUT_DAYS days
  recentHealthMetrics: HealthMetric[]; // last METRICS_LIMIT docs
}

// ── Context ───────────────────────────────────────────────────────────────────

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const uid = user?.uid ?? null;

  // Tasks
  const [activeTasks,      setActiveTasks]      = useState<Task[]>([]);
  const [tasksLoading,     setTasksLoading]      = useState(true);
  const [completedTasks,   setCompletedTasks]    = useState<Task[]>([]);
  const [completedLoading, setCompletedLoading]  = useState(false);
  const [hasMoreCompleted, setHasMoreCompleted]  = useState(true);
  const completedCursor = useRef<DocumentSnapshot | null>(null);

  // Habits
  const [habits,        setHabits]       = useState<Habit[]>([]);
  const [habitsLoading, setHabitsLoading] = useState(true);
  const [habitLogs,     setHabitLogs]    = useState<HabitLog[]>([]);

  // Whiteboard
  const [notes,   setNotes]   = useState<StickyNote[]>([]);
  const [strokes, setStrokes] = useState<DrawingStroke[]>([]);

  // Links
  const [links,         setLinks]         = useState<WorkLink[]>([]);
  const [linkSections,  setLinkSections]  = useState<LinkSection[]>([]);
  const [linksLoading,  setLinksLoading]  = useState(true);

  // Home extras
  const [recentWorkouts,       setRecentWorkouts]       = useState<Workout[]>([]);
  const [recentHealthMetrics,  setRecentHealthMetrics]  = useState<HealthMetric[]>([]);

  // ── Reset on user change ───────────────────────────────────────────────────

  useEffect(() => {
    setActiveTasks([]);
    setTasksLoading(true);
    setCompletedTasks([]);
    setCompletedLoading(false);
    setHasMoreCompleted(true);
    completedCursor.current = null;
    setHabits([]);
    setHabitsLoading(true);
    setHabitLogs([]);
    setNotes([]);
    setStrokes([]);
    setLinks([]);
    setLinkSections([]);
    setLinksLoading(true);
    setRecentWorkouts([]);
    setRecentHealthMetrics([]);
  }, [uid]);

  // ── Real-time subscriptions ────────────────────────────────────────────────

  useEffect(() => {
    if (!uid) return;
    const col = (name: string) => collection(db, 'users', uid, name);
    const unsubs: Array<() => void> = [];

    // Active tasks (status == 'todo')
    unsubs.push(onSnapshot(
      query(col('tasks'), where('status', '==', 'todo'), orderBy('createdAt', 'desc')),
      (snap) => {
        setActiveTasks(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Task)));
        setTasksLoading(false);
      },
    ));

    // Habits
    unsubs.push(onSnapshot(
      query(col('habits'), orderBy('createdAt', 'asc')),
      (snap) => {
        setHabits(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Habit)));
        setHabitsLoading(false);
      },
    ));

    // Habit logs — last 60 days
    const habitLogFrom = Timestamp.fromMillis(Date.now() - HABIT_LOG_DAYS * 86_400_000);
    unsubs.push(onSnapshot(
      query(col('habit_logs'), where('date', '>=', habitLogFrom), orderBy('date', 'desc')),
      (snap) => setHabitLogs(snap.docs.map((d) => ({ id: d.id, ...d.data() } as HabitLog))),
    ));

    // Notes
    unsubs.push(onSnapshot(
      query(col('notes'), orderBy('createdAt', 'asc')),
      (snap) => setNotes(snap.docs.map((d) => ({ id: d.id, ...d.data() } as StickyNote))),
    ));

    // Drawing strokes
    unsubs.push(onSnapshot(
      query(col('strokes'), orderBy('createdAt', 'asc')),
      (snap) => setStrokes(snap.docs.map((d) => ({ id: d.id, ...d.data() } as DrawingStroke))),
    ));

    // Links (no ordering — sorted client-side by section)
    unsubs.push(onSnapshot(
      query(col('links')),
      (snap) => {
        setLinks(snap.docs.map((d) => ({ id: d.id, ...d.data() } as WorkLink)));
        setLinksLoading(false);
      },
    ));

    // Link sections
    unsubs.push(onSnapshot(
      query(col('link_sections'), orderBy('order', 'asc')),
      (snap) => setLinkSections(snap.docs.map((d) => ({ id: d.id, ...d.data() } as LinkSection))),
    ));

    // Recent workouts — last 30 days
    const workoutFrom = Timestamp.fromMillis(Date.now() - WORKOUT_DAYS * 86_400_000);
    unsubs.push(onSnapshot(
      query(col('workouts'), where('date', '>=', workoutFrom), orderBy('date', 'desc')),
      (snap) => setRecentWorkouts(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Workout))),
    ));

    // Health metrics — most recent 30 docs
    unsubs.push(onSnapshot(
      query(col('health_metrics'), orderBy('date', 'desc'), limit(METRICS_LIMIT)),
      (snap) => setRecentHealthMetrics(snap.docs.map((d) => ({ id: d.id, ...d.data() } as HealthMetric))),
    ));

    return () => unsubs.forEach((u) => u());
  }, [uid]);

  // ── Paginated completed tasks ──────────────────────────────────────────────

  const loadMoreCompleted = useCallback(async () => {
    if (!uid || completedLoading || !hasMoreCompleted) return;
    setCompletedLoading(true);
    try {
      const col = collection(db, 'users', uid, 'tasks');
      const snap = await getDocs(
        completedCursor.current
          ? query(col, where('status', '==', 'done'), orderBy('completedAt', 'desc'), startAfter(completedCursor.current), limit(COMPLETED_PAGE))
          : query(col, where('status', '==', 'done'), orderBy('completedAt', 'desc'), limit(COMPLETED_PAGE)),
      );
      setCompletedTasks((prev) => [
        ...prev,
        ...snap.docs.map((d) => ({ id: d.id, ...d.data() } as Task)),
      ]);
      completedCursor.current = snap.docs[snap.docs.length - 1] ?? null;
      setHasMoreCompleted(snap.docs.length === COMPLETED_PAGE);
    } finally {
      setCompletedLoading(false);
    }
  }, [uid, completedLoading, hasMoreCompleted]);

  // Call this when a task is un-completed so the list stays fresh
  const resetCompleted = useCallback(() => {
    setCompletedTasks([]);
    completedCursor.current = null;
    setHasMoreCompleted(true);
  }, []);

  // ── Value ─────────────────────────────────────────────────────────────────

  const value: DataContextValue = {
    activeTasks, tasksLoading,
    completedTasks, completedLoading, hasMoreCompleted, loadMoreCompleted, resetCompleted,
    habits, habitsLoading, habitLogs,
    notes, strokes,
    links, linkSections, linksLoading,
    recentWorkouts, recentHealthMetrics,
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used within DataProvider');
  return ctx;
}
