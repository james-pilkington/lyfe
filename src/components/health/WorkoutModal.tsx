import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Timestamp } from 'firebase/firestore';
import { Workout, CardioData, StrengthExercise } from '../../types';
import { getRecentStrengthWorkouts } from '../../services/workouts.service';
import { ExercisePicker, LastUsed } from './ExercisePicker';

// ── Cardio types ─────────────────────────────────────────────────────────────

const CARDIO_TYPES = [
  { label: 'Running',    emoji: '🏃' },
  { label: 'Cycling',    emoji: '🚴' },
  { label: 'Walking',    emoji: '🚶' },
  { label: 'Swimming',   emoji: '🏊' },
  { label: 'Rowing',     emoji: '🚣' },
  { label: 'HIIT',       emoji: '⚡' },
  { label: 'Elliptical', emoji: '🔄' },
  { label: 'Stair Master', emoji: '🪜' },
];

// ── Draft types ───────────────────────────────────────────────────────────────

interface DraftSet { reps: string; weight: string; }
interface DraftExercise {
  exerciseName: string;
  muscleGroup: string;
  sets: DraftSet[];
  lastUsed?: LastUsed;
}

const newExercise = (): DraftExercise => ({
  exerciseName: '',
  muscleGroup: '',
  sets: [{ reps: '', weight: '' }],
});

// ── Helpers ───────────────────────────────────────────────────────────────────

function buildHistoryMap(workouts: Workout[]): Record<string, LastUsed> {
  const map: Record<string, LastUsed> = {};
  for (const w of workouts) {
    if (!w.strengthData) continue;
    for (const ex of w.strengthData) {
      if (!map[ex.exerciseName] && ex.sets.length > 0) {
        const last = ex.sets[ex.sets.length - 1];
        map[ex.exerciseName] = { weight: last.weight, reps: last.reps };
      }
    }
  }
  return map;
}

function draftFromWorkout(workout: Workout, historyMap: Record<string, LastUsed>): DraftExercise[] {
  if (!workout.strengthData || workout.strengthData.length === 0) return [newExercise()];
  return workout.strengthData.map((ex) => ({
    exerciseName: ex.exerciseName,
    muscleGroup: ex.muscleGroup,
    sets: ex.sets.map((s) => ({ reps: String(s.reps), weight: String(s.weight) })),
    lastUsed: historyMap[ex.exerciseName],
  }));
}

// ── Props ─────────────────────────────────────────────────────────────────────

interface Props {
  visible: boolean;
  date: Date;
  userId: string;
  editWorkout?: Workout | null;
  onClose: () => void;
  onSave: (workout: Omit<Workout, 'id'>) => Promise<void>;
  onUpdate?: (workoutId: string, updates: Partial<Omit<Workout, 'id'>>) => Promise<void>;
}

// ── Component ─────────────────────────────────────────────────────────────────

export function WorkoutModal({ visible, date, userId, editWorkout, onClose, onSave, onUpdate }: Props) {
  const { height: screenHeight } = useWindowDimensions();
  const isEditMode = !!editWorkout;

  const [workoutType, setWorkoutType] = useState<'strength' | 'cardio'>('strength');
  const [name, setName] = useState('');
  const [cardioType, setCardioType] = useState('Running');
  // Cardio
  const [distance, setDistance] = useState('');
  const [duration, setDuration] = useState('');
  const [speed, setSpeed] = useState('');
  const [calories, setCalories] = useState('');
  // Strength
  const [exercises, setExercises] = useState<DraftExercise[]>([newExercise()]);
  const [historyMap, setHistoryMap] = useState<Record<string, LastUsed>>({});
  // Exercise picker
  const [pickerExIdx, setPickerExIdx] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  // ── Initialise / reset on open ─────────────────────────────────────────────

  useEffect(() => {
    if (!visible) return;
    setLoading(false);

    // Fetch exercise history
    getRecentStrengthWorkouts(userId).then((recent) => {
      const map = buildHistoryMap(recent);
      setHistoryMap(map);

      if (editWorkout && editWorkout.type === 'strength') {
        setExercises(draftFromWorkout(editWorkout, map));
      }
    });

    if (editWorkout) {
      setWorkoutType(editWorkout.type);
      setName(editWorkout.type === 'strength' ? editWorkout.name : '');
      if (editWorkout.type === 'cardio') {
        const knownType = CARDIO_TYPES.find(t => t.label === editWorkout.name);
        setCardioType(knownType ? editWorkout.name : 'Running');
      }
      if (editWorkout.type === 'cardio' && editWorkout.cardioData) {
        const cd = editWorkout.cardioData;
        setDistance(cd.distance > 0 ? String(cd.distance) : '');
        setDuration(cd.time > 0 ? String(cd.time) : '');
        setSpeed(cd.speed > 0 ? String(cd.speed) : '');
        setCalories(cd.calories > 0 ? String(cd.calories) : '');
      } else if (editWorkout.type === 'strength') {
        setDistance(''); setDuration(''); setSpeed(''); setCalories('');
      }
    } else {
      setWorkoutType('strength');
      setName('');
      setCardioType('Running');
      setDistance(''); setDuration(''); setSpeed(''); setCalories('');
      setExercises([newExercise()]);
    }
  }, [visible, editWorkout, userId]);

  // ── Auto-calculate speed from distance + duration ──────────────────────────

  useEffect(() => {
    const d = parseFloat(distance);
    const t = parseFloat(duration);
    if (d > 0 && t > 0) {
      setSpeed((d / (t / 60)).toFixed(1));
    }
  }, [distance, duration]);

  // ── Exercise helpers ───────────────────────────────────────────────────────

  const setExerciseName = (idx: number, name: string, muscleGroup: string) =>
    setExercises((prev) => prev.map((ex, i) =>
      i === idx ? { ...ex, exerciseName: name, muscleGroup, lastUsed: historyMap[name] } : ex,
    ));

  const addExercise = () => setExercises((prev) => [...prev, newExercise()]);

  const removeExercise = (idx: number) =>
    setExercises((prev) => prev.filter((_, i) => i !== idx));

  const updateSet = (exIdx: number, sIdx: number, field: 'reps' | 'weight', val: string) =>
    setExercises((prev) => prev.map((ex, i) => {
      if (i !== exIdx) return ex;
      return { ...ex, sets: ex.sets.map((s, j) => j === sIdx ? { ...s, [field]: val } : s) };
    }));

  const addSet = (exIdx: number) =>
    setExercises((prev) => prev.map((ex, i) =>
      i === exIdx ? { ...ex, sets: [...ex.sets, { reps: '', weight: '' }] } : ex,
    ));

  const removeSet = (exIdx: number, sIdx: number) =>
    setExercises((prev) => prev.map((ex, i) =>
      i === exIdx ? { ...ex, sets: ex.sets.filter((_, j) => j !== sIdx) } : ex,
    ));

  // ── Save ───────────────────────────────────────────────────────────────────

  const canSave = (workoutType === 'cardio' || name.trim().length > 0) && !loading;

  const handleSave = async () => {
    if (!canSave) return;
    setLoading(true);
    try {
      const workoutDate = new Date(date);
      workoutDate.setHours(8, 0, 0, 0);

      const resolvedName = workoutType === 'cardio' ? cardioType : name.trim();
      const base = { name: resolvedName, date: Timestamp.fromDate(workoutDate) };

      let payload: Omit<Workout, 'id'>;
      if (workoutType === 'cardio') {
        const cardioData: CardioData = {
          distance: parseFloat(distance) || 0,
          time: parseFloat(duration) || 0,
          speed: parseFloat(speed) || 0,
          calories: parseFloat(calories) || 0,
        };
        payload = { ...base, type: 'cardio', cardioData };
      } else {
        const strengthData: StrengthExercise[] = exercises
          .filter((ex) => ex.exerciseName.trim())
          .map((ex) => ({
            exerciseName: ex.exerciseName.trim(),
            muscleGroup: ex.muscleGroup.trim(),
            sets: ex.sets
              .filter((s) => s.reps || s.weight)
              .map((s) => ({ reps: parseInt(s.reps) || 0, weight: parseFloat(s.weight) || 0 })),
          }))
          .filter((ex) => ex.sets.length > 0);
        payload = { ...base, type: 'strength', strengthData };
      }

      if (isEditMode && onUpdate && editWorkout) {
        await onUpdate(editWorkout.id, payload);
      } else {
        await onSave(payload);
      }
    } finally {
      setLoading(false);
    }
  };

  // Close picker if WorkoutModal is dismissed externally
  useEffect(() => {
    if (!visible) setPickerExIdx(null);
  }, [visible]);

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <>
      <Modal
        visible={visible && pickerExIdx === null}
        transparent
        animationType="slide"
        onRequestClose={onClose}
        statusBarTranslucent
      >
        <View style={styles.overlay}>
          <TouchableOpacity style={styles.backdropTouch} onPress={onClose} activeOpacity={1} />

          <View style={[styles.sheet, { height: screenHeight * 0.88 }]}>

            {/* Fixed header */}
            <View style={styles.sheetHeader}>
              <View style={styles.sheetDragHandle} />
              <View style={styles.sheetTitleRow}>
                <Text style={styles.sheetTitle}>
                  {isEditMode ? 'Edit Workout' : 'Log Workout'}
                </Text>
                <TouchableOpacity onPress={onClose} hitSlop={12}>
                  <Ionicons name="close" size={24} color="#64748b" />
                </TouchableOpacity>
              </View>
            </View>

            {/* Scrollable form */}
            <ScrollView
              style={styles.formScroll}
              contentContainerStyle={styles.formContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {/* Type selector — locked in edit mode */}
              <Text style={styles.fieldLabel}>Type</Text>
              <View style={styles.typeRow}>
                <TypeBtn
                  label="Strength" iconName="barbell-outline"
                  active={workoutType === 'strength'}
                  onPress={() => !isEditMode && setWorkoutType('strength')}
                  disabled={isEditMode}
                />
                <TypeBtn
                  label="Cardio" iconName="bicycle-outline"
                  active={workoutType === 'cardio'}
                  onPress={() => !isEditMode && setWorkoutType('cardio')}
                  disabled={isEditMode}
                />
              </View>

              {/* Name / cardio type */}
              {workoutType === 'cardio' ? (
                <>
                  <Text style={styles.fieldLabel}>Cardio Type</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <View style={styles.cardioTypeRow}>
                      {CARDIO_TYPES.map((ct) => (
                        <TouchableOpacity
                          key={ct.label}
                          style={[styles.cardioChip, cardioType === ct.label && styles.cardioChipActive]}
                          onPress={() => setCardioType(ct.label)}
                          disabled={loading}
                        >
                          <Text style={styles.cardioChipEmoji}>{ct.emoji}</Text>
                          <Text style={[styles.cardioChipText, cardioType === ct.label && styles.cardioChipTextActive]}>
                            {ct.label}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </ScrollView>
                </>
              ) : (
                <>
                  <Text style={styles.fieldLabel}>Workout name</Text>
                  <TextInput
                    style={styles.input}
                    value={name}
                    onChangeText={setName}
                    placeholder="e.g. Push Day, Pull Day…"
                    placeholderTextColor="#94a3b8"
                    returnKeyType="next"
                    editable={!loading}
                  />
                </>
              )}

              {/* ── Cardio ──────────────────────────────── */}
              {workoutType === 'cardio' && (
                <>
                  <View style={styles.twoCol}>
                    <View style={styles.colField}>
                      <Text style={styles.fieldLabel}>Distance (mi)</Text>
                      <TextInput style={styles.input} value={distance} onChangeText={setDistance} keyboardType="decimal-pad" placeholder="0" placeholderTextColor="#94a3b8" />
                    </View>
                    <View style={styles.colField}>
                      <Text style={styles.fieldLabel}>Time (min)</Text>
                      <TextInput style={styles.input} value={duration} onChangeText={setDuration} keyboardType="decimal-pad" placeholder="0" placeholderTextColor="#94a3b8" />
                    </View>
                  </View>
                  <View style={styles.twoCol}>
                    <View style={styles.colField}>
                      <Text style={styles.fieldLabel}>Speed (mph)</Text>
                      <TextInput style={styles.input} value={speed} onChangeText={setSpeed} keyboardType="decimal-pad" placeholder="auto" placeholderTextColor="#94a3b8" />
                    </View>
                    <View style={styles.colField}>
                      <Text style={styles.fieldLabel}>Calories</Text>
                      <TextInput style={styles.input} value={calories} onChangeText={setCalories} keyboardType="decimal-pad" placeholder="optional" placeholderTextColor="#94a3b8" />
                    </View>
                  </View>
                </>
              )}

              {/* ── Strength ─────────────────────────────── */}
              {workoutType === 'strength' && (
                <>
                  <Text style={[styles.fieldLabel, { marginTop: 16 }]}>Exercises</Text>

                  {exercises.map((ex, exIdx) => (
                    <View key={exIdx} style={styles.exerciseCard}>
                      <View style={styles.exerciseHeader}>
                        <Text style={styles.exerciseNum}>Exercise {exIdx + 1}</Text>
                        {exercises.length > 1 && (
                          <TouchableOpacity onPress={() => removeExercise(exIdx)} hitSlop={8}>
                            <Ionicons name="trash-outline" size={16} color="#94a3b8" />
                          </TouchableOpacity>
                        )}
                      </View>

                      {/* Exercise picker button */}
                      <TouchableOpacity
                        style={styles.pickerBtn}
                        onPress={() => setPickerExIdx(exIdx)}
                        disabled={loading}
                        activeOpacity={0.7}
                      >
                        {ex.exerciseName ? (
                          <View style={styles.pickerBtnFilled}>
                            <View>
                              <Text style={styles.pickerExName}>{ex.exerciseName}</Text>
                              {ex.muscleGroup ? (
                                <Text style={styles.pickerExGroup}>{ex.muscleGroup}</Text>
                              ) : null}
                            </View>
                            {ex.lastUsed && (
                              <Text style={styles.pickerLastUsed}>
                                Last: {ex.lastUsed.weight} lbs × {ex.lastUsed.reps}
                              </Text>
                            )}
                          </View>
                        ) : (
                          <Text style={styles.pickerPlaceholder}>Tap to select exercise…</Text>
                        )}
                        <Ionicons name="chevron-forward" size={16} color="#94a3b8" />
                      </TouchableOpacity>

                      {/* Sets */}
                      {ex.sets.map((s, sIdx) => (
                        <View key={sIdx} style={styles.setRow}>
                          <Text style={styles.setLabel}>Set {sIdx + 1}</Text>
                          <View style={styles.setInputs}>
                            <TextInput
                              style={styles.setInput}
                              value={s.reps}
                              onChangeText={(v) => updateSet(exIdx, sIdx, 'reps', v)}
                              keyboardType="number-pad"
                              placeholder="Reps"
                              placeholderTextColor="#94a3b8"
                              editable={!loading}
                            />
                            <Text style={styles.setX}>×</Text>
                            <TextInput
                              style={styles.setInput}
                              value={s.weight}
                              onChangeText={(v) => updateSet(exIdx, sIdx, 'weight', v)}
                              keyboardType="decimal-pad"
                              placeholder="lbs"
                              placeholderTextColor="#94a3b8"
                              editable={!loading}
                            />
                          </View>
                          {ex.sets.length > 1 && (
                            <TouchableOpacity onPress={() => removeSet(exIdx, sIdx)} hitSlop={8} style={styles.removeSet}>
                              <Ionicons name="remove-circle-outline" size={20} color="#94a3b8" />
                            </TouchableOpacity>
                          )}
                        </View>
                      ))}

                      <TouchableOpacity style={styles.addSetBtn} onPress={() => addSet(exIdx)}>
                        <Ionicons name="add" size={14} color="#6366f1" />
                        <Text style={styles.addSetText}>Add Set</Text>
                      </TouchableOpacity>
                    </View>
                  ))}

                  <TouchableOpacity style={styles.addExerciseBtn} onPress={addExercise}>
                    <Ionicons name="add-circle-outline" size={18} color="#6366f1" />
                    <Text style={styles.addExerciseText}>Add Exercise</Text>
                  </TouchableOpacity>
                </>
              )}
            </ScrollView>

            {/* Fixed footer */}
            <View style={styles.sheetFooter}>
              <TouchableOpacity
                style={[styles.saveBtn, !canSave && styles.saveBtnDisabled]}
                onPress={handleSave}
                disabled={!canSave}
              >
                {loading
                  ? <ActivityIndicator color="#fff" />
                  : <Text style={styles.saveBtnText}>{isEditMode ? 'Save Changes' : 'Log Workout'}</Text>
                }
              </TouchableOpacity>
            </View>

          </View>
        </View>
      </Modal>

      {/* Exercise picker — nested outside the main modal sheet so it can slide up over it */}
      <ExercisePicker
        visible={pickerExIdx !== null}
        historyMap={historyMap}
        onSelect={(exName, muscleGroup) => {
          if (pickerExIdx !== null) {
            setExerciseName(pickerExIdx, exName, muscleGroup);
          }
          setPickerExIdx(null);
        }}
        onClose={() => setPickerExIdx(null)}
      />
    </>
  );
}

// ── Type button ───────────────────────────────────────────────────────────────

function TypeBtn({
  label, iconName, active, onPress, disabled,
}: {
  label: string;
  iconName: React.ComponentProps<typeof Ionicons>['name'];
  active: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <TouchableOpacity
      style={[styles.typeBtn, active && styles.typeBtnActive, disabled && styles.typeBtnDisabled]}
      onPress={onPress}
      disabled={disabled}
    >
      <Ionicons name={iconName} size={16} color={active ? '#fff' : '#64748b'} />
      <Text style={[styles.typeBtnText, active && styles.typeBtnTextActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const INDIGO = '#6366f1';
const SLATE_900 = '#0f172a';
const SLATE_500 = '#64748b';
const SLATE_200 = '#e2e8f0';
const SLATE_50 = '#f8fafc';
const SLATE_100 = '#f1f5f9';

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  backdropTouch: { ...StyleSheet.absoluteFillObject },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.12, shadowRadius: 16 },
      default: {},
    }),
    elevation: 16,
  },
  sheetHeader: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: SLATE_200 },
  sheetDragHandle: { width: 36, height: 4, backgroundColor: SLATE_200, borderRadius: 2, alignSelf: 'center', marginBottom: 12 },
  sheetTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sheetTitle: { fontSize: 18, fontWeight: '700', color: SLATE_900 },
  formScroll: { flex: 1 },
  formContent: { padding: 20, paddingBottom: 8 },
  sheetFooter: { padding: 16, paddingBottom: Platform.OS === 'ios' ? 28 : 16, borderTopWidth: 1, borderTopColor: SLATE_200 },

  // Type
  typeRow: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  typeBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 10, borderWidth: 1.5, borderColor: SLATE_200, backgroundColor: SLATE_50 },
  typeBtnActive: { backgroundColor: INDIGO, borderColor: INDIGO },
  typeBtnDisabled: { opacity: 0.6 },
  typeBtnText: { fontSize: 14, fontWeight: '600', color: SLATE_500 },
  typeBtnTextActive: { color: '#fff' },

  // Cardio type chips
  cardioTypeRow: { flexDirection: 'row', gap: 8, paddingVertical: 4 },
  cardioChip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 12, paddingVertical: 9,
    borderRadius: 20, borderWidth: 1.5, borderColor: SLATE_200, backgroundColor: SLATE_50,
  },
  cardioChipActive: { backgroundColor: INDIGO, borderColor: INDIGO },
  cardioChipEmoji: { fontSize: 16 },
  cardioChipText: { fontSize: 13, fontWeight: '600', color: SLATE_500 },
  cardioChipTextActive: { color: '#fff' },

  // Fields
  fieldLabel: { fontSize: 13, fontWeight: '600', color: SLATE_500, marginBottom: 6, marginTop: 14 },
  input: { height: 46, borderWidth: 1.5, borderColor: SLATE_200, borderRadius: 10, paddingHorizontal: 14, fontSize: 15, color: SLATE_900, backgroundColor: SLATE_50 },
  twoCol: { flexDirection: 'row', gap: 10 },
  colField: { flex: 1 },

  // Exercise card
  exerciseCard: { backgroundColor: SLATE_100, borderRadius: 12, padding: 12, marginBottom: 10 },
  exerciseHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  exerciseNum: { fontSize: 13, fontWeight: '700', color: INDIGO },

  // Exercise picker button
  pickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    borderWidth: 1.5,
    borderColor: SLATE_200,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
    minHeight: 44,
  },
  pickerBtnFilled: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginRight: 6 },
  pickerExName: { fontSize: 14, fontWeight: '600', color: SLATE_900 },
  pickerExGroup: { fontSize: 11, color: SLATE_500, marginTop: 1 },
  pickerLastUsed: { fontSize: 12, color: INDIGO, fontWeight: '600' },
  pickerPlaceholder: { fontSize: 14, color: '#94a3b8', flex: 1 },

  // Sets
  setRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  setLabel: { fontSize: 12, fontWeight: '600', color: SLATE_500, width: 42 },
  setInputs: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  setInput: { flex: 1, height: 36, borderWidth: 1.5, borderColor: SLATE_200, borderRadius: 8, paddingHorizontal: 8, fontSize: 14, color: SLATE_900, backgroundColor: '#fff', textAlign: 'center' },
  setX: { fontSize: 14, color: SLATE_500 },
  removeSet: { padding: 2 },

  addSetBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 10, alignSelf: 'flex-start' },
  addSetText: { fontSize: 13, fontWeight: '600', color: INDIGO },

  addExerciseBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: 10, borderWidth: 1.5, borderStyle: 'dashed', borderColor: INDIGO, marginTop: 4 },
  addExerciseText: { fontSize: 14, fontWeight: '600', color: INDIGO },

  // Save
  saveBtn: { height: 52, backgroundColor: INDIGO, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  saveBtnDisabled: { opacity: 0.45 },
  saveBtnText: { fontSize: 16, fontWeight: '700', color: '#fff' },
});
