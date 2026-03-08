import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Timestamp } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { Habit, HabitLog, Workout } from '../types';
import {
  addHabit,
  deleteHabit,
  logHabitCompletion,
  getHabitLogsForWeek,
} from '../services/habits.service';
import { getWorkoutsForWeek } from '../services/workouts.service';
import { AddHabitModal } from '../components/habits/AddHabitModal';

// ── Palette — one color per habit (cycles) ────────────────────────────────────

const HABIT_COLORS = [
  '#6366f1', // indigo
  '#f59e0b', // amber
  '#10b981', // emerald
  '#ef4444', // red
  '#3b82f6', // blue
  '#8b5cf6', // violet
  '#ec4899', // pink
  '#14b8a6', // teal
];

// ── Date helpers ──────────────────────────────────────────────────────────────

const DAY_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function getMonday(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay(); // 0 = Sun, 1 = Mon …
  d.setDate(d.getDate() + (day === 0 ? -6 : 1 - day));
  d.setHours(0, 0, 0, 0);
  return d;
}

function getWeekDays(monday: Date): Date[] {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(d.getDate() + i);
    return d;
  });
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** "YYYY-MM-DD" — safe for alphabetical date comparisons */
function dateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatWeekRange(monday: Date): string {
  const sunday = new Date(monday);
  sunday.setDate(sunday.getDate() + 6);
  const s = `${MONTH_ABBR[monday.getMonth()]} ${monday.getDate()}`;
  const e = `${MONTH_ABBR[sunday.getMonth()]} ${sunday.getDate()}`;
  return `${s} – ${e}`;
}

// ── HabitCard ─────────────────────────────────────────────────────────────────

interface HabitCardProps {
  habit: Habit;
  color: string;
  days: Date[];
  today: Date;
  isCompleted: (day: Date) => boolean;
  isToggling: (day: Date) => boolean;
  onToggle: (day: Date) => void;
  onDelete: () => void;
}

function HabitCard({ habit, color, days, today, isCompleted, isToggling, onToggle, onDelete }: HabitCardProps) {
  const isLinked = habit.type === 'linked_workout';

  return (
    <View style={[styles.card, { borderLeftColor: color }]}>

      {/* ── Card header ────────────────────────────────── */}
      <View style={styles.cardHeader}>
        <View style={styles.cardTitleRow}>
          <View style={[styles.colorDot, { backgroundColor: color }]} />
          <Text style={styles.habitName} numberOfLines={1}>{habit.name}</Text>
        </View>
        <View style={styles.cardActions}>
          {isLinked && (
            <View style={[styles.badge, { borderColor: color }]}>
              <Ionicons name="flash-outline" size={11} color={color} />
              <Text style={[styles.badgeText, { color }]}>
                {habit.linkedWorkoutType}
              </Text>
            </View>
          )}
          <TouchableOpacity onPress={onDelete} hitSlop={8}>
            <Ionicons name="trash-outline" size={16} color="#94a3b8" />
          </TouchableOpacity>
        </View>
      </View>

      {/* ── Day grid ───────────────────────────────────── */}
      <View style={styles.dayGrid}>
        {days.map((day, i) => {
          const completed = isCompleted(day);
          const isToday = isSameDay(day, today);
          const isFuture = dateKey(day) > dateKey(today);
          const spinning = isToggling(day);
          const canTap = !isLinked && !isFuture;

          return (
            <TouchableOpacity
              key={i}
              style={styles.dayCell}
              onPress={() => canTap && onToggle(day)}
              disabled={!canTap || spinning}
              activeOpacity={canTap ? 0.6 : 1}
            >
              <Text style={[styles.dayLetter, isToday && styles.dayLetterToday]}>
                {DAY_LABELS[i]}
              </Text>
              <Text style={[
                styles.dayNumber,
                isToday && styles.dayNumberToday,
                isFuture && styles.dimText,
              ]}>
                {day.getDate()}
              </Text>
              <View style={[
                styles.circle,
                completed && { backgroundColor: color, borderColor: color },
                isToday && !completed && styles.circleToday,
                isFuture && styles.circleFuture,
              ]}>
                {spinning ? (
                  <ActivityIndicator size="small" color={color} style={styles.spinnerScale} />
                ) : completed ? (
                  <Ionicons name={isLinked ? 'flash' : 'checkmark'} size={14} color="#fff" />
                ) : null}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

    </View>
  );
}

// ── HabitsScreen ──────────────────────────────────────────────────────────────

export function HabitsScreen() {
  const { user } = useAuth();
  const { habits } = useData();
  const [weekStart, setWeekStart] = useState<Date>(() => getMonday(new Date()));
  const [logs, setLogs] = useState<HabitLog[]>([]);
  const [weekWorkouts, setWeekWorkouts] = useState<Workout[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [toggling, setToggling] = useState<Set<string>>(new Set());
  const [showAdd, setShowAdd] = useState(false);

  const today = new Date();
  const days = getWeekDays(weekStart);

  // Fetch logs + workouts whenever the viewed week changes
  const fetchWeekData = useCallback(async () => {
    if (!user) return;
    setLoadingData(true);
    try {
      const [fetchedLogs, fetchedWorkouts] = await Promise.all([
        getHabitLogsForWeek(user.uid, weekStart),
        getWorkoutsForWeek(user.uid, weekStart),
      ]);
      setLogs(fetchedLogs);
      setWeekWorkouts(fetchedWorkouts);
    } finally {
      setLoadingData(false);
    }
  }, [user, weekStart]);

  useEffect(() => {
    fetchWeekData();
  }, [fetchWeekData]);

  // ── Completion resolution ─────────────────────────────────────────────────

  function isCompleted(habit: Habit, day: Date): boolean {
    const k = dateKey(day);
    if (habit.type === 'linked_workout') {
      return weekWorkouts.some(
        (w) => w.type === habit.linkedWorkoutType && dateKey(w.date.toDate()) === k,
      );
    }
    return logs.some(
      (l) => l.habitId === habit.id && dateKey(l.date.toDate()) === k && l.completed,
    );
  }

  // ── Toggle ────────────────────────────────────────────────────────────────

  async function toggleDay(habit: Habit, day: Date) {
    if (!user) return;
    const key = `${habit.id}:${dateKey(day)}`;
    if (toggling.has(key)) return;
    setToggling((prev) => new Set(prev).add(key));
    try {
      await logHabitCompletion(user.uid, habit.id, day, !isCompleted(habit, day));
      await fetchWeekData();
    } finally {
      setToggling((prev) => {
        const s = new Set(prev);
        s.delete(key);
        return s;
      });
    }
  }

  // ── Delete ────────────────────────────────────────────────────────────────

  function handleDelete(habit: Habit) {
    if (!user) return;
    Alert.alert(
      'Delete habit',
      `Delete "${habit.name}"? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => deleteHabit(user.uid, habit.id) },
      ],
    );
  }

  // ── Add ───────────────────────────────────────────────────────────────────

  async function handleAdd(
    name: string,
    type: 'boolean' | 'linked_workout',
    linkedWorkoutType?: string,
  ) {
    if (!user) return;
    await addHabit(user.uid, {
      name,
      type,
      createdAt: Timestamp.now(),
      ...(linkedWorkoutType ? { linkedWorkoutType } : {}),
    });
    setShowAdd(false);
  }

  // ── Week navigation ───────────────────────────────────────────────────────

  function shiftWeek(delta: number) {
    setWeekStart((d) => {
      const n = new Date(d);
      n.setDate(n.getDate() + delta * 7);
      return n;
    });
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <View style={styles.root}>

      {/* ── Week navigator ───────────────────────────────── */}
      <View style={styles.weekNav}>
        <TouchableOpacity onPress={() => shiftWeek(-1)} hitSlop={12} style={styles.navBtn}>
          <Ionicons name="chevron-back" size={20} color="#0f172a" />
        </TouchableOpacity>
        <Text style={styles.weekLabel}>{formatWeekRange(weekStart)}</Text>
        <TouchableOpacity onPress={() => shiftWeek(1)} hitSlop={12} style={styles.navBtn}>
          <Ionicons name="chevron-forward" size={20} color="#0f172a" />
        </TouchableOpacity>
      </View>

      {/* ── Body ─────────────────────────────────────────── */}
      {loadingData ? (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color="#6366f1" />
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {habits.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons name="checkmark-done-circle-outline" size={72} color="#cbd5e1" />
              <Text style={styles.emptyTitle}>No habits yet</Text>
              <Text style={styles.emptySubtitle}>
                Add your first habit to start building better daily routines.
              </Text>
            </View>
          ) : (
            habits.map((habit, idx) => (
              <HabitCard
                key={habit.id}
                habit={habit}
                color={HABIT_COLORS[idx % HABIT_COLORS.length]}
                days={days}
                today={today}
                isCompleted={(day) => isCompleted(habit, day)}
                isToggling={(day) => toggling.has(`${habit.id}:${dateKey(day)}`)}
                onToggle={(day) => toggleDay(habit, day)}
                onDelete={() => handleDelete(habit)}
              />
            ))
          )}

          {/* Add habit button — always visible at the bottom */}
          <TouchableOpacity
            style={styles.addBtn}
            onPress={() => setShowAdd(true)}
            activeOpacity={0.7}
          >
            <Ionicons name="add-circle-outline" size={20} color="#6366f1" />
            <Text style={styles.addBtnText}>Add Habit</Text>
          </TouchableOpacity>
        </ScrollView>
      )}

      <AddHabitModal
        visible={showAdd}
        onClose={() => setShowAdd(false)}
        onAdd={handleAdd}
      />

    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },

  // Week navigator
  weekNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  navBtn: {
    padding: 4,
  },
  weekLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0f172a',
  },

  // Loading / empty
  loader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    alignItems: 'center',
    paddingTop: 64,
    paddingBottom: 32,
    gap: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
    maxWidth: 260,
    lineHeight: 20,
  },

  // Scroll
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
    gap: 12,
  },

  // Add button
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#6366f1',
    marginTop: 4,
  },
  addBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#6366f1',
  },

  // Habit card
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 14,
    borderTopWidth: 1,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderLeftWidth: 4,
    borderTopColor: '#e2e8f0',
    borderRightColor: '#e2e8f0',
    borderBottomColor: '#e2e8f0',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    marginRight: 8,
  },
  colorDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    flexShrink: 0,
  },
  habitName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0f172a',
    flex: 1,
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'capitalize',
  },

  // Day grid
  dayGrid: {
    flexDirection: 'row',
  },
  dayCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  dayLetter: {
    fontSize: 11,
    fontWeight: '500',
    color: '#94a3b8',
  },
  dayLetterToday: {
    color: '#6366f1',
    fontWeight: '700',
  },
  dayNumber: {
    fontSize: 11,
    color: '#64748b',
  },
  dayNumberToday: {
    color: '#6366f1',
    fontWeight: '700',
  },
  dimText: {
    color: '#cbd5e1',
  },
  circle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  circleToday: {
    borderWidth: 2,
    borderColor: '#6366f1',
  },
  circleFuture: {
    borderColor: '#f1f5f9',
    backgroundColor: '#f8fafc',
  },
  spinnerScale: {
    transform: [{ scale: 0.55 }],
  },
});
