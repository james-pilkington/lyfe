import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Platform,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { HealthMetric, FoodLog, Workout } from '../types';
import { getMetricForDate, logWeight, logFood, logSteps } from '../services/healthMetrics.service';
import { getWorkoutsForDate, addWorkout, updateWorkout, deleteWorkout } from '../services/workouts.service';
import { getUserProfile, updateUserGoals } from '../services/auth.service';
import { WeightModal } from '../components/health/WeightModal';
import { FoodLogModal } from '../components/health/FoodLogModal';
import { WorkoutModal } from '../components/health/WorkoutModal';
import { StepsModal } from '../components/health/StepsModal';
import { GoalsModal, Goals } from '../components/health/GoalsModal';

// ── Date helpers ──────────────────────────────────────────────────────────────

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatDate(date: Date, today: Date): string {
  if (isSameDay(date, today)) return 'Today';
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  if (isSameDay(date, yesterday)) return 'Yesterday';
  return `${DAY_NAMES[date.getDay()]} ${MONTH_ABBR[date.getMonth()]} ${date.getDate()}`;
}

function fmtNum(n: number): string {
  return n.toLocaleString();
}

// ── Sub-components ────────────────────────────────────────────────────────────

function SectionCard({ children, style }: { children: React.ReactNode; style?: object }) {
  return <View style={[styles.sectionCard, style]}>{children}</View>;
}

/** Thin progress bar: 0–1 fill ratio, capped at 1 */
function GoalBar({ ratio, color }: { ratio: number; color: string }) {
  const pct = Math.min(ratio, 1);
  return (
    <View style={styles.goalBarTrack}>
      <View style={[styles.goalBarFill, { width: `${Math.round(pct * 100)}%` as any, backgroundColor: color }]} />
    </View>
  );
}

function GoalRow({
  icon, iconColor, iconBg, label, current, goal, unit, color, lossMode,
}: {
  icon: string; iconColor: string; iconBg: string;
  label: string; current: number | null; goal: number | null; unit: string; color: string;
  lossMode?: boolean; // for weight-loss goals: lower current = better
}) {
  const hasGoal = goal && goal > 0;

  let ratio = 0;
  let progressNode: React.ReactNode;

  if (lossMode && hasGoal && current !== null) {
    // Progress = how close current is to goal from above; ratio=1 when current<=goal
    ratio = current <= goal! ? 1 : goal! / current;
    const lbsLeft = Math.max(0, +(current - goal!).toFixed(1));
    const atTarget = current <= goal!;
    progressNode = atTarget ? (
      <Text style={[styles.goalProgress, { color: '#10b981', fontWeight: '700' }]}>At target! 🎯</Text>
    ) : (
      <Text style={styles.goalProgress}>
        <Text style={[styles.goalPct, { color }]}>{lbsLeft} lbs</Text>
        {' to lose  (target: '}{goal} {unit}{')'}
      </Text>
    );
  } else {
    ratio = hasGoal && current !== null ? current / goal! : 0;
    const pct = Math.round(Math.min(ratio, 1) * 100);
    progressNode = hasGoal ? (
      <Text style={styles.goalProgress}>
        {current !== null ? fmtNum(current) : '—'} / {fmtNum(goal!)} {unit}
        {current !== null && <Text style={[styles.goalPct, { color }]}> {pct}%</Text>}
      </Text>
    ) : (
      <Text style={styles.goalNotSet}>No goal set</Text>
    );
  }

  return (
    <View style={styles.goalRow}>
      <View style={[styles.goalIcon, { backgroundColor: iconBg }]}>
        <Ionicons name={icon as any} size={15} color={iconColor} />
      </View>
      <View style={styles.goalRowContent}>
        <View style={styles.goalRowTop}>
          <Text style={styles.goalLabel}>{label}</Text>
          {hasGoal ? progressNode : <Text style={styles.goalNotSet}>No goal set</Text>}
        </View>
        {hasGoal && current !== null && (
          <GoalBar ratio={Math.min(ratio, 1)} color={lossMode && current <= goal! ? '#10b981' : color} />
        )}
      </View>
    </View>
  );
}

function WorkoutCard({
  workout,
  onEdit,
  onDelete,
}: {
  workout: Workout;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const isStrength = workout.type === 'strength';
  return (
    <View style={styles.workoutCard}>
      <View style={styles.workoutCardHeader}>
        <View style={styles.workoutTitleRow}>
          <View style={[styles.workoutBadge, isStrength ? styles.badgeStrength : styles.badgeCardio]}>
            <Ionicons name={isStrength ? 'barbell-outline' : 'bicycle-outline'} size={12} color="#fff" />
          </View>
          <Text style={styles.workoutName} numberOfLines={1}>{workout.name}</Text>
        </View>
        <View style={styles.workoutActions}>
          <TouchableOpacity onPress={onEdit} hitSlop={8} style={styles.workoutActionBtn}>
            <Ionicons name="create-outline" size={15} color="#6366f1" />
          </TouchableOpacity>
          <TouchableOpacity onPress={onDelete} hitSlop={8} style={styles.workoutActionBtn}>
            <Ionicons name="trash-outline" size={15} color="#94a3b8" />
          </TouchableOpacity>
        </View>
      </View>

      {isStrength && workout.strengthData && workout.strengthData.length > 0 && (
        <View style={styles.exerciseList}>
          {workout.strengthData.map((ex, i) => (
            <View key={i} style={styles.exerciseRow}>
              <Text style={styles.exerciseName}>{ex.exerciseName}</Text>
              <Text style={styles.exerciseSets}>
                {ex.sets.map((s) => `${s.reps}×${s.weight}lbs`).join('  ')}
              </Text>
            </View>
          ))}
        </View>
      )}

      {!isStrength && workout.cardioData && (
        <View style={styles.cardioStats}>
          {workout.cardioData.distance > 0 && <StatChip label="Distance" value={`${workout.cardioData.distance}mi`} />}
          {workout.cardioData.time > 0 && <StatChip label="Time" value={`${workout.cardioData.time}min`} />}
          {workout.cardioData.speed > 0 && <StatChip label="Speed" value={`${workout.cardioData.speed}mph`} />}
          {workout.cardioData.calories > 0 && <StatChip label="Calories" value={`${workout.cardioData.calories}kcal`} />}
        </View>
      )}
    </View>
  );
}

function StatChip({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.statChip}>
      <Text style={styles.statChipLabel}>{label}</Text>
      <Text style={styles.statChipValue}>{value}</Text>
    </View>
  );
}

// ── HealthScreen ──────────────────────────────────────────────────────────────

export function HealthScreen() {
  const { user } = useAuth();
  const today = startOfDay(new Date());

  const [selectedDate, setSelectedDate] = useState<Date>(today);
  const [metric, setMetric] = useState<HealthMetric | null>(null);
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [loading, setLoading] = useState(true);

  // Goals from user profile
  const [goals, setGoals] = useState<Goals>({});

  // Modal visibility
  const [showWeight, setShowWeight] = useState(false);
  const [showFood, setShowFood] = useState(false);
  const [showWorkout, setShowWorkout] = useState(false);
  const [showSteps, setShowSteps] = useState(false);
  const [showGoals, setShowGoals] = useState(false);

  // Workout edit state
  const [editingWorkout, setEditingWorkout] = useState<Workout | null>(null);

  // ── Fetch user profile goals ───────────────────────────────────────────────

  useEffect(() => {
    if (!user) return;
    getUserProfile(user.uid).then((profile) => {
      if (!profile) return;
      setGoals({
        targetWeight:       profile.targetWeight,
        stepsGoal:          profile.stepsGoal,
        activeCaloriesGoal: profile.activeCaloriesGoal,
      });
    });
  }, [user]);

  // ── Data fetching ─────────────────────────────────────────────────────────

  const fetchDayData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [m, ws] = await Promise.all([
        getMetricForDate(user.uid, selectedDate),
        getWorkoutsForDate(user.uid, selectedDate),
      ]);
      setMetric(m);
      setWorkouts(ws);
    } finally {
      setLoading(false);
    }
  }, [user, selectedDate]);

  useEffect(() => { fetchDayData(); }, [fetchDayData]);

  // ── Save handlers ─────────────────────────────────────────────────────────

  async function handleSaveWeight(weight: number) {
    if (!user) return;
    await logWeight(user.uid, selectedDate, weight);
    setShowWeight(false);
    await fetchDayData();
  }

  async function handleSaveFood(foodLog: FoodLog) {
    if (!user) return;
    await logFood(user.uid, selectedDate, foodLog);
    setShowFood(false);
    await fetchDayData();
  }

  async function handleSaveWorkout(workout: Omit<Workout, 'id'>) {
    if (!user) return;
    await addWorkout(user.uid, workout);
    setShowWorkout(false);
    await fetchDayData();
  }

  async function handleUpdateWorkout(workoutId: string, updates: Partial<Omit<Workout, 'id'>>) {
    if (!user) return;
    await updateWorkout(user.uid, workoutId, updates);
    setEditingWorkout(null);
    setShowWorkout(false);
    await fetchDayData();
  }

  async function handleSaveSteps(steps: number, activeCalories: number) {
    if (!user) return;
    await logSteps(user.uid, selectedDate, steps, activeCalories);
    setShowSteps(false);
    await fetchDayData();
  }

  async function handleSaveGoals(newGoals: Goals) {
    if (!user) return;
    await updateUserGoals(user.uid, newGoals);
    setGoals(newGoals);
    setShowGoals(false);
  }

  function handleDeleteWorkout(workoutId: string) {
    if (!user) return;
    const doDelete = async () => {
      await deleteWorkout(user.uid, workoutId);
      await fetchDayData();
    };
    if (Platform.OS === 'web') {
      if (window.confirm('Remove this workout?')) doDelete();
    } else {
      Alert.alert('Delete workout', 'Remove this workout?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: doDelete },
      ]);
    }
  }

  // ── Date navigation ───────────────────────────────────────────────────────

  const isToday = isSameDay(selectedDate, today);

  function shiftDate(delta: number) {
    setSelectedDate((d) => {
      const n = new Date(d);
      n.setDate(n.getDate() + delta);
      return n;
    });
  }

  // ── Derived values ────────────────────────────────────────────────────────

  const food = metric?.foodLog ?? null;
  const weight = metric?.weight && metric.weight > 0 ? metric.weight : null;
  const steps = metric?.steps && metric.steps > 0 ? metric.steps : null;
  const activeCalories = metric?.activeCalories && metric.activeCalories > 0 ? metric.activeCalories : null;

  return (
    <View style={styles.root}>

      {/* ── Date navigator ───────────────────────────────── */}
      <View style={styles.dateNav}>
        <TouchableOpacity onPress={() => shiftDate(-1)} hitSlop={12} style={styles.navBtn}>
          <Ionicons name="chevron-back" size={20} color="#0f172a" />
        </TouchableOpacity>
        <Text style={styles.dateLabel}>{formatDate(selectedDate, today)}</Text>
        <TouchableOpacity
          onPress={() => shiftDate(1)}
          hitSlop={12}
          style={styles.navBtn}
          disabled={isToday}
        >
          <Ionicons name="chevron-forward" size={20} color={isToday ? '#cbd5e1' : '#0f172a'} />
        </TouchableOpacity>
      </View>

      {/* ── Body ─────────────────────────────────────────── */}
      {loading ? (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color="#6366f1" />
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >

          {/* ── Goals card ────────────────────────────────── */}
          <SectionCard>
            <View style={styles.cardHeader}>
              <View style={styles.cardTitleRow}>
                <View style={[styles.iconCircle, { backgroundColor: '#ede9fe' }]}>
                  <Ionicons name="trophy-outline" size={18} color="#6366f1" />
                </View>
                <Text style={styles.cardTitle}>Goals</Text>
              </View>
              <TouchableOpacity style={styles.editBtn} onPress={() => setShowGoals(true)}>
                <Text style={styles.editBtnText}>Edit</Text>
              </TouchableOpacity>
            </View>

            <GoalRow
              icon="scale-outline" iconColor="#10b981" iconBg="#dcfce7"
              label="Weight" unit="lbs" color="#10b981"
              current={weight} goal={goals.targetWeight ?? null}
              lossMode
            />
            <GoalRow
              icon="walk-outline" iconColor="#10b981" iconBg="#dcfce7"
              label="Steps" unit="steps" color="#10b981"
              current={steps} goal={goals.stepsGoal ?? null}
            />
            <GoalRow
              icon="flame-outline" iconColor="#f59e0b" iconBg="#fef3c7"
              label="Active Calories" unit="kcal" color="#f59e0b"
              current={activeCalories} goal={goals.activeCaloriesGoal ?? null}
            />
          </SectionCard>

          {/* ── Weight card ───────────────────────────────── */}
          <SectionCard>
            <View style={styles.cardHeader}>
              <View style={styles.cardTitleRow}>
                <View style={[styles.iconCircle, { backgroundColor: '#dbeafe' }]}>
                  <Ionicons name="scale-outline" size={18} color="#3b82f6" />
                </View>
                <Text style={styles.cardTitle}>Weight</Text>
              </View>
              <TouchableOpacity style={styles.editBtn} onPress={() => setShowWeight(true)}>
                <Text style={styles.editBtnText}>{weight ? 'Edit' : 'Log'}</Text>
              </TouchableOpacity>
            </View>

            {weight ? (
              <View style={styles.weightDisplay}>
                <Text style={styles.weightValue}>{weight}</Text>
                <Text style={styles.weightUnit}>lbs</Text>
              </View>
            ) : (
              <Text style={styles.emptyHint}>No weight logged for this day.</Text>
            )}
          </SectionCard>

          {/* ── Steps & Activity card ─────────────────────── */}
          <SectionCard>
            <View style={styles.cardHeader}>
              <View style={styles.cardTitleRow}>
                <View style={[styles.iconCircle, { backgroundColor: '#dcfce7' }]}>
                  <Ionicons name="walk-outline" size={18} color="#10b981" />
                </View>
                <Text style={styles.cardTitle}>Activity</Text>
              </View>
              <TouchableOpacity style={styles.editBtn} onPress={() => setShowSteps(true)}>
                <Text style={styles.editBtnText}>{steps ? 'Edit' : 'Log'}</Text>
              </TouchableOpacity>
            </View>

            {steps !== null || activeCalories !== null ? (
              <View style={styles.activityRow}>
                {steps !== null && (
                  <View style={styles.activityStat}>
                    <Text style={styles.activityValue}>{fmtNum(steps)}</Text>
                    <Text style={styles.activityLabel}>steps</Text>
                  </View>
                )}
                {activeCalories !== null && (
                  <View style={styles.activityStat}>
                    <Text style={styles.activityValue}>{fmtNum(activeCalories)}</Text>
                    <Text style={styles.activityLabel}>active kcal</Text>
                  </View>
                )}
              </View>
            ) : (
              <Text style={styles.emptyHint}>No activity logged for this day.</Text>
            )}
          </SectionCard>

          {/* ── Nutrition card ────────────────────────────── */}
          <SectionCard>
            <View style={styles.cardHeader}>
              <View style={styles.cardTitleRow}>
                <View style={[styles.iconCircle, { backgroundColor: '#dcfce7' }]}>
                  <Ionicons name="nutrition-outline" size={18} color="#10b981" />
                </View>
                <Text style={styles.cardTitle}>Nutrition</Text>
              </View>
              <TouchableOpacity style={styles.editBtn} onPress={() => setShowFood(true)}>
                <Text style={styles.editBtnText}>{food ? 'Edit' : 'Log'}</Text>
              </TouchableOpacity>
            </View>

            {food ? (
              <>
                <View style={styles.calorieRow}>
                  <Text style={styles.calorieValue}>{food.calories}</Text>
                  <Text style={styles.calorieUnit}>kcal</Text>
                </View>
                <View style={styles.macroRow}>
                  <MacroChip label="Protein" value={food.protein} color="#6366f1" />
                  <MacroChip label="Carbs" value={food.carbs} color="#f59e0b" />
                  <MacroChip label="Fat" value={food.fat} color="#ef4444" />
                </View>
              </>
            ) : (
              <Text style={styles.emptyHint}>No nutrition logged for this day.</Text>
            )}
          </SectionCard>

          {/* ── Workouts section ──────────────────────────── */}
          <View style={styles.workoutsSection}>
            <View style={styles.workoutsSectionHeader}>
              <View style={styles.cardTitleRow}>
                <View style={[styles.iconCircle, { backgroundColor: '#fce7f3' }]}>
                  <Ionicons name="fitness-outline" size={18} color="#ec4899" />
                </View>
                <Text style={styles.cardTitle}>Workouts</Text>
              </View>
            </View>

            {workouts.length === 0 && (
              <Text style={[styles.emptyHint, { marginBottom: 8 }]}>No workouts logged for this day.</Text>
            )}

            {workouts.map((w) => (
              <WorkoutCard
                key={w.id}
                workout={w}
                onEdit={() => { setEditingWorkout(w); setShowWorkout(true); }}
                onDelete={() => handleDeleteWorkout(w.id)}
              />
            ))}

            <TouchableOpacity
              style={styles.addWorkoutBtn}
              onPress={() => { setEditingWorkout(null); setShowWorkout(true); }}
              activeOpacity={0.7}
            >
              <Ionicons name="add-circle-outline" size={18} color="#6366f1" />
              <Text style={styles.addWorkoutText}>Log Workout</Text>
            </TouchableOpacity>
          </View>

        </ScrollView>
      )}

      {/* ── Modals ───────────────────────────────────────── */}
      <WeightModal
        visible={showWeight}
        currentWeight={weight}
        onClose={() => setShowWeight(false)}
        onSave={handleSaveWeight}
      />
      <StepsModal
        visible={showSteps}
        currentSteps={steps}
        currentActiveCalories={activeCalories}
        onClose={() => setShowSteps(false)}
        onSave={handleSaveSteps}
      />
      <FoodLogModal
        visible={showFood}
        current={food}
        onClose={() => setShowFood(false)}
        onSave={handleSaveFood}
      />
      <WorkoutModal
        visible={showWorkout}
        date={selectedDate}
        userId={user?.uid ?? ''}
        editWorkout={editingWorkout}
        onClose={() => { setShowWorkout(false); setEditingWorkout(null); }}
        onSave={handleSaveWorkout}
        onUpdate={handleUpdateWorkout}
      />
      <GoalsModal
        visible={showGoals}
        current={goals}
        onClose={() => setShowGoals(false)}
        onSave={handleSaveGoals}
      />
    </View>
  );
}

// ── MacroChip ─────────────────────────────────────────────────────────────────

function MacroChip({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <View style={styles.macroChip}>
      <View style={[styles.macroDot, { backgroundColor: color }]} />
      <Text style={styles.macroLabel}>{label}</Text>
      <Text style={styles.macroValue}>{value}g</Text>
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const INDIGO = '#6366f1';
const SLATE_900 = '#0f172a';
const SLATE_500 = '#64748b';
const SLATE_400 = '#94a3b8';
const SLATE_200 = '#e2e8f0';

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f8fafc' },

  // Date navigator
  dateNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: SLATE_200,
  },
  navBtn: { padding: 4 },
  dateLabel: { fontSize: 15, fontWeight: '600', color: SLATE_900 },

  // Body
  loader: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 32, gap: 12 },

  // Section card
  sectionCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: SLATE_200,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: SLATE_900 },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#ede9fe',
  },
  editBtnText: { fontSize: 13, fontWeight: '600', color: INDIGO },
  emptyHint: { fontSize: 13, color: SLATE_400, fontStyle: 'italic' },

  // Goals section
  goalRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 12 },
  goalIcon: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  goalRowContent: { flex: 1 },
  goalRowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  goalLabel: { fontSize: 13, fontWeight: '600', color: SLATE_900 },
  goalProgress: { fontSize: 12, color: SLATE_500 },
  goalPct: { fontWeight: '700' },
  goalNotSet: { fontSize: 12, color: SLATE_400, fontStyle: 'italic' },
  goalBarTrack: { height: 4, backgroundColor: '#f1f5f9', borderRadius: 2, overflow: 'hidden' },
  goalBarFill: { height: 4, borderRadius: 2 },

  // Weight
  weightDisplay: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  weightValue: { fontSize: 36, fontWeight: '800', color: SLATE_900 },
  weightUnit: { fontSize: 16, fontWeight: '600', color: SLATE_500 },

  // Activity (steps)
  activityRow: { flexDirection: 'row', gap: 20 },
  activityStat: {},
  activityValue: { fontSize: 28, fontWeight: '800', color: SLATE_900 },
  activityLabel: { fontSize: 12, color: SLATE_500, fontWeight: '500', marginTop: 1 },

  // Nutrition
  calorieRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4, marginBottom: 10 },
  calorieValue: { fontSize: 32, fontWeight: '800', color: SLATE_900 },
  calorieUnit: { fontSize: 14, fontWeight: '600', color: SLATE_500 },
  macroRow: { flexDirection: 'row', gap: 8 },
  macroChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    padding: 8,
    borderWidth: 1,
    borderColor: SLATE_200,
  },
  macroDot: { width: 8, height: 8, borderRadius: 4 },
  macroLabel: { fontSize: 11, color: SLATE_500, flex: 1 },
  macroValue: { fontSize: 13, fontWeight: '700', color: SLATE_900 },

  // Workouts section
  workoutsSection: { gap: 10 },
  workoutsSectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  workoutCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: SLATE_200,
  },
  workoutCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  workoutTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  workoutActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  workoutActionBtn: { padding: 4 },
  workoutBadge: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  badgeStrength: { backgroundColor: '#8b5cf6' },
  badgeCardio: { backgroundColor: '#3b82f6' },
  workoutName: { fontSize: 14, fontWeight: '600', color: SLATE_900, flex: 1 },
  exerciseList: { gap: 4 },
  exerciseRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  exerciseName: { fontSize: 13, color: SLATE_500, flex: 1 },
  exerciseSets: { fontSize: 13, fontWeight: '600', color: SLATE_900 },
  cardioStats: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  statChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: '#f1f5f9',
    borderRadius: 6,
  },
  statChipLabel: { fontSize: 10, color: SLATE_500 },
  statChipValue: { fontSize: 13, fontWeight: '700', color: SLATE_900 },

  addWorkoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: INDIGO,
  },
  addWorkoutText: { fontSize: 15, fontWeight: '600', color: INDIGO },
});
