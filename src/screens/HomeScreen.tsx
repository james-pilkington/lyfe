import React, { useEffect, useMemo, useState } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { TabId } from '../navigation/TabBar';
import { UserProfile } from '../types';
import { getUserProfile } from '../services/auth.service';

// ── Helpers ───────────────────────────────────────────────────────────────────

function greeting(h: number): string {
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatTime(d: Date): string {
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatFullDate(d: Date): string {
  return d.toLocaleDateString([], {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  });
}

function formatShortDate(d: Date): string {
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function dateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

const MOTIVATIONS = [
  'Your future self will thank you.',
  'A workout is just 1% of your day.',
  'Consistency beats perfection every time.',
  'Strong body, sharp mind.',
  "The only bad workout is the one that didn't happen.",
  'Move today, feel it tomorrow.',
  'Progress is progress, no matter how small.',
];

// ── HomeScreen ────────────────────────────────────────────────────────────────

interface Props {
  onNavigate?: (tab: TabId) => void;
}

export function HomeScreen({ onNavigate }: Props) {
  const { user } = useAuth();
  const {
    activeTasks, completedTasks,
    habits, habitLogs,
    recentWorkouts: workouts,
    recentHealthMetrics: healthMetrics,
  } = useData();

  const [now, setNow] = useState(new Date());
  const [profile, setProfile] = useState<UserProfile | null>(null);

  // Clock — refreshes every minute
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  // One-time profile fetch (for target weight)
  useEffect(() => {
    if (!user) return;
    getUserProfile(user.uid).then(setProfile).catch(() => {});
  }, [user]);

  // ── Derived data ─────────────────────────────────────────────────────────────

  const todayKey = dateKey(now);

  // Tasks due today
  const { tasksPending, tasksDoneToday } = useMemo(() => {
    const start = new Date(now); start.setHours(0, 0, 0, 0);
    const end   = new Date(now); end.setHours(23, 59, 59, 999);
    const dueToday = (t: { dueDate?: { toDate(): Date } }) => {
      if (!t.dueDate) return false;
      const d = t.dueDate.toDate();
      return d >= start && d <= end;
    };
    return {
      tasksPending:   activeTasks.filter(dueToday),
      tasksDoneToday: completedTasks.filter(dueToday),
    };
  }, [activeTasks, completedTasks, now]);

  // Habits today
  const habitStatusToday = useMemo(() => {
    const completedIds = new Set(
      habitLogs
        .filter(l => dateKey(l.date.toDate()) === todayKey && l.completed)
        .map(l => l.habitId),
    );
    const workoutTypesToday = new Set(
      workouts.filter(w => dateKey(w.date.toDate()) === todayKey).map(w => w.type),
    );
    return habits.map(h => {
      const done =
        h.type === 'linked_workout' && h.linkedWorkoutType
          ? workoutTypesToday.has(h.linkedWorkoutType as 'strength' | 'cardio')
          : completedIds.has(h.id);
      return { habit: h, done };
    });
  }, [habits, habitLogs, workouts, todayKey]);

  const habitsCompleted = habitStatusToday.filter(h => h.done).length;
  const habitsTotal     = habits.length;
  const habitsPendingNames = habitStatusToday.filter(h => !h.done).map(h => h.habit.name);

  // Workouts
  const todayWorkouts = useMemo(
    () => workouts.filter(w => dateKey(w.date.toDate()) === todayKey),
    [workouts, todayKey],
  );
  const lastWorkout     = workouts[0]; // subscribeToWorkouts returns sorted desc
  const daysSinceLast   = useMemo(() => {
    if (!lastWorkout) return null;
    const ms = now.getTime() - lastWorkout.date.toDate().getTime();
    return Math.max(0, Math.floor(ms / 86_400_000));
  }, [lastWorkout, now]);

  // Health
  const latestMetric  = healthMetrics[0];
  const currentWeight = latestMetric?.weight ?? null;
  const targetWeight  = profile?.targetWeight ?? null;
  const weightDelta   = currentWeight != null && targetWeight != null
    ? +(currentWeight - targetWeight).toFixed(1)
    : null;

  // Motivation text (changes daily)
  const motivationText = MOTIVATIONS[new Date(todayKey).getDay() % MOTIVATIONS.length];

  // Days-badge colour
  const daysColor =
    daysSinceLast === null ? '#6366f1'
    : daysSinceLast <= 1  ? '#10b981'
    : daysSinceLast <= 2  ? '#f59e0b'
    : '#ef4444';

  const daysBg =
    daysSinceLast === null ? '#eef2ff'
    : daysSinceLast <= 1  ? '#f0fdf4'
    : daysSinceLast <= 2  ? '#fefce8'
    : '#fef2f2';

  // ── Render ────────────────────────────────────────────────────────────────────

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >

      {/* ── Time / Greeting hero ──────────────────────────── */}
      <View style={styles.hero}>
        <Text style={styles.heroGreeting}>{greeting(now.getHours())}</Text>
        <Text style={styles.heroTime}>{formatTime(now)}</Text>
        <Text style={styles.heroDate}>{formatFullDate(now)}</Text>
      </View>

      {/* ── Tile grid ─────────────────────────────────────── */}
      <View style={styles.grid}>

        {/* ── Tasks (full width) ── */}
        <TouchableOpacity
          style={styles.card}
          onPress={() => onNavigate?.('productivity')}
          activeOpacity={0.82}
        >
          <View style={styles.cardHeader}>
            <View style={[styles.cardIconWrap, { backgroundColor: '#eef2ff' }]}>
              <Ionicons name="checkmark-circle-outline" size={18} color="#6366f1" />
            </View>
            <Text style={styles.cardLabel}>Tasks Today</Text>
            <Ionicons name="chevron-forward" size={15} color="#cbd5e1" />
          </View>

          {tasksPending.length === 0 && tasksDoneToday.length === 0 ? (
            <Text style={styles.emptyHint}>No tasks due today</Text>
          ) : tasksPending.length === 0 ? (
            <View style={styles.inlineRow}>
              <Ionicons name="checkmark-circle" size={22} color="#10b981" />
              <Text style={[styles.subText, { color: '#10b981', fontWeight: '600' }]}>
                All {tasksDoneToday.length} task{tasksDoneToday.length !== 1 ? 's' : ''} done — great work!
              </Text>
            </View>
          ) : (
            <>
              <View style={styles.inlineRow}>
                <Text style={styles.bigNum}>{tasksPending.length}</Text>
                <Text style={styles.bigNumLabel}> remaining</Text>
                {tasksDoneToday.length > 0 && (
                  <View style={styles.greenPill}>
                    <Text style={styles.greenPillText}>{tasksDoneToday.length} done</Text>
                  </View>
                )}
              </View>
              {tasksPending.slice(0, 3).map(t => (
                <View key={t.id} style={styles.taskRow}>
                  <View style={[styles.taskDot, {
                    backgroundColor: t.priority === 'high' ? '#ef4444'
                      : t.priority === 'medium' ? '#f59e0b' : '#94a3b8',
                  }]} />
                  <Text style={styles.taskName} numberOfLines={1}>{t.title}</Text>
                </View>
              ))}
              {tasksPending.length > 3 && (
                <Text style={styles.moreLink}>+{tasksPending.length - 3} more</Text>
              )}
            </>
          )}
        </TouchableOpacity>

        {/* ── Habits + Weight (half-width row) ── */}
        <View style={styles.halfRow}>

          {/* Habits */}
          <TouchableOpacity
            style={[styles.card, styles.halfCard]}
            onPress={() => onNavigate?.('habits')}
            activeOpacity={0.82}
          >
            <View style={[styles.cardIconWrap, { backgroundColor: '#fdf4ff', marginBottom: 10 }]}>
              <Ionicons name="checkmark-done-circle-outline" size={18} color="#8b5cf6" />
            </View>
            <Text style={styles.cardLabel}>Habits</Text>
            <Text style={styles.halfBig}>
              {habitsCompleted}
              <Text style={styles.halfBigDenom}>/{habitsTotal}</Text>
            </Text>
            <View style={styles.progressTrack}>
              <View style={[
                styles.progressFill,
                {
                  width: habitsTotal > 0
                    ? `${Math.round((habitsCompleted / habitsTotal) * 100)}%`
                    : '0%',
                  backgroundColor: '#8b5cf6',
                },
              ]} />
            </View>
            {habitsPendingNames.length > 0 ? (
              <Text style={styles.subText} numberOfLines={2}>
                {habitsPendingNames.slice(0, 2).join(', ')}
                {habitsPendingNames.length > 2 ? ` +${habitsPendingNames.length - 2}` : ''}
              </Text>
            ) : habitsTotal > 0 ? (
              <Text style={[styles.subText, { color: '#10b981' }]}>All done!</Text>
            ) : null}
          </TouchableOpacity>

          {/* Weight */}
          <TouchableOpacity
            style={[styles.card, styles.halfCard]}
            onPress={() => onNavigate?.('health')}
            activeOpacity={0.82}
          >
            <View style={[styles.cardIconWrap, { backgroundColor: '#fff1f2', marginBottom: 10 }]}>
              <Ionicons name="heart-outline" size={18} color="#ef4444" />
            </View>
            <Text style={styles.cardLabel}>Weight</Text>
            {currentWeight != null ? (
              <>
                <Text style={styles.halfBig}>
                  {currentWeight.toFixed(1)}
                  <Text style={styles.halfBigUnit}> lbs</Text>
                </Text>
                {weightDelta !== null ? (
                  <Text style={[styles.subText, { color: weightDelta <= 0 ? '#10b981' : '#6366f1' }]}>
                    {weightDelta === 0
                      ? 'At target! 🎯'
                      : weightDelta < 0
                      ? `${Math.abs(weightDelta)} lbs below target`
                      : `${weightDelta} lbs to lose`}
                  </Text>
                ) : (
                  <Text style={styles.subText}>Set a target in Health</Text>
                )}
              </>
            ) : (
              <Text style={styles.emptyHint}>No data yet</Text>
            )}
          </TouchableOpacity>

        </View>

        {/* ── Workout (full width) ── */}
        <TouchableOpacity
          style={styles.card}
          onPress={() => onNavigate?.('health')}
          activeOpacity={0.82}
        >
          <View style={styles.cardHeader}>
            <View style={[styles.cardIconWrap, { backgroundColor: '#f0fdf4' }]}>
              <Ionicons name="barbell-outline" size={18} color="#10b981" />
            </View>
            <Text style={styles.cardLabel}>Workout</Text>
            <Ionicons name="chevron-forward" size={15} color="#cbd5e1" />
          </View>

          {todayWorkouts.length > 0 ? (
            <>
              {todayWorkouts.map(w => (
                <View key={w.id} style={styles.workoutRow}>
                  <View style={[styles.typeBadge, {
                    backgroundColor: w.type === 'strength' ? '#eef2ff' : '#f0fdf4',
                  }]}>
                    <Text style={[styles.typeBadgeText, {
                      color: w.type === 'strength' ? '#6366f1' : '#10b981',
                    }]}>
                      {w.type === 'strength' ? 'Strength' : 'Cardio'}
                    </Text>
                  </View>
                  <Text style={styles.workoutName}>{w.name}</Text>
                </View>
              ))}
              <View style={[styles.inlineRow, { marginTop: 8 }]}>
                <Ionicons name="checkmark-circle" size={16} color="#10b981" />
                <Text style={[styles.subText, { color: '#10b981' }]}>Workout logged today</Text>
              </View>
            </>
          ) : (
            <>
              <Text style={styles.motivationText}>&ldquo;{motivationText}&rdquo;</Text>
              {lastWorkout ? (
                <View style={styles.lastWorkoutRow}>
                  <View style={[styles.daysBadge, { backgroundColor: daysBg }]}>
                    <Text style={[styles.daysBadgeNum, { color: daysColor }]}>
                      {daysSinceLast}
                    </Text>
                    <Text style={[styles.daysBadgeSub, { color: daysColor }]}>days</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.lastWorkoutMeta}>Last workout</Text>
                    <Text style={styles.lastWorkoutName} numberOfLines={1}>
                      {lastWorkout.name}
                    </Text>
                    <Text style={styles.lastWorkoutDate}>
                      {formatShortDate(lastWorkout.date.toDate())}
                    </Text>
                  </View>
                </View>
              ) : (
                <Text style={styles.emptyHint}>No workouts logged yet — start today!</Text>
              )}
            </>
          )}
        </TouchableOpacity>

      </View>
    </ScrollView>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const SLATE_900 = '#0f172a';
const SLATE_600 = '#475569';
const SLATE_400 = '#94a3b8';
const SLATE_200 = '#e2e8f0';

const cardShadow = Platform.select({
  ios:     { shadowColor: SLATE_900, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 10 },
  default: { elevation: 3 },
}) as object;

const styles = StyleSheet.create({
  root:    { flex: 1, backgroundColor: '#f1f5f9' },
  content: { paddingBottom: 40 },

  // ── Hero ──────────────────────────────────────────────────────────────────
  hero: {
    backgroundColor: SLATE_900,
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 36,
  },
  heroGreeting: { fontSize: 14, fontWeight: '500', color: '#64748b', marginBottom: 6 },
  heroTime:     { fontSize: 56, fontWeight: '800', color: '#ffffff', letterSpacing: -1.5, lineHeight: 64 },
  heroDate:     { fontSize: 15, fontWeight: '500', color: '#475569', marginTop: 6 },

  // ── Grid ──────────────────────────────────────────────────────────────────
  grid: { padding: 16, gap: 12 },

  // ── Cards ─────────────────────────────────────────────────────────────────
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 18,
    ...cardShadow,
  },
  halfRow:  { flexDirection: 'row', gap: 12 },
  halfCard: { flex: 1 },

  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  cardIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardLabel: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
    color: SLATE_400,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  emptyHint: { fontSize: 13, color: SLATE_400, marginTop: 2 },

  // ── Task tile ─────────────────────────────────────────────────────────────
  inlineRow:   { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bigNum:      { fontSize: 40, fontWeight: '800', color: SLATE_900, lineHeight: 46 },
  bigNumLabel: { fontSize: 17, color: SLATE_400, fontWeight: '500', alignSelf: 'flex-end', marginBottom: 4 },
  greenPill:   { marginLeft: 'auto', backgroundColor: '#f0fdf4', borderRadius: 12, paddingHorizontal: 9, paddingVertical: 3 },
  greenPillText: { fontSize: 12, fontWeight: '700', color: '#10b981' },
  taskRow:     { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5, borderTopWidth: 1, borderTopColor: '#f1f5f9' },
  taskDot:     { width: 7, height: 7, borderRadius: 4 },
  taskName:    { fontSize: 14, color: SLATE_600, flex: 1 },
  moreLink:    { fontSize: 12, color: SLATE_400, marginTop: 6 },

  // ── Half tiles ────────────────────────────────────────────────────────────
  halfBig:      { fontSize: 30, fontWeight: '800', color: SLATE_900, marginTop: 2 },
  halfBigDenom: { fontSize: 16, color: SLATE_400, fontWeight: '500' },
  halfBigUnit:  { fontSize: 13, color: SLATE_400, fontWeight: '500' },
  subText:      { fontSize: 12, color: SLATE_400, marginTop: 5, lineHeight: 17 },
  progressTrack: {
    height: 5, backgroundColor: SLATE_200, borderRadius: 3,
    marginTop: 10, marginBottom: 6, overflow: 'hidden',
  },
  progressFill: { height: 5, borderRadius: 3 },

  // ── Workout tile ──────────────────────────────────────────────────────────
  motivationText: {
    fontSize: 15, color: SLATE_600, fontStyle: 'italic',
    lineHeight: 22, marginBottom: 16,
  },
  lastWorkoutRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  daysBadge:      {
    width: 56, height: 56, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center',
  },
  daysBadgeNum:   { fontSize: 20, fontWeight: '800', lineHeight: 24 },
  daysBadgeSub:   { fontSize: 10, fontWeight: '600' },
  lastWorkoutMeta: { fontSize: 11, color: SLATE_400, fontWeight: '500', textTransform: 'uppercase', letterSpacing: 0.5 },
  lastWorkoutName: { fontSize: 15, fontWeight: '700', color: SLATE_900, marginTop: 2 },
  lastWorkoutDate: { fontSize: 12, color: SLATE_400, marginTop: 1 },
  workoutRow:      { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  typeBadge:       { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  typeBadgeText:   { fontSize: 11, fontWeight: '700' },
  workoutName:     { fontSize: 14, color: SLATE_600, fontWeight: '500', flex: 1 },
});
