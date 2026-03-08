import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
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
import { Task, TaskPriority, RecurringInterval } from '../../types';

interface Props {
  visible: boolean;
  editTask?: Task | null;
  existingCategories?: string[];
  onClose: () => void;
  onSave: (task: Omit<Task, 'id'>) => Promise<void>;
  onUpdate?: (taskId: string, updates: Partial<Omit<Task, 'id'>>) => Promise<void>;
  onDelete?: (taskId: string) => void;
}

// ── Config ────────────────────────────────────────────────────────────────────

const PRIORITIES: TaskPriority[] = ['low', 'medium', 'high'];
const PRIORITY_LABEL: Record<TaskPriority, string> = { low: 'Low', medium: 'Medium', high: 'High' };
const PRIORITY_COLOR: Record<TaskPriority, string> = { low: '#10b981', medium: '#f59e0b', high: '#ef4444' };

const RECURRING_OPTIONS: { value: RecurringInterval; label: string }[] = [
  { value: 'none',    label: 'None'    },
  { value: 'daily',   label: 'Daily'   },
  { value: 'weekly',  label: 'Weekly'  },
  { value: 'monthly', label: 'Monthly' },
];

// ── Mini calendar ─────────────────────────────────────────────────────────────

const MONTH_NAMES = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];
const DAY_HEADERS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

function MiniCalendar({
  value,
  onChange,
  initDate,
}: {
  value: Date | null;
  onChange: (d: Date | null) => void;
  initDate: Date;
}) {
  const [viewYear, setViewYear] = useState(initDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initDate.getMonth());

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const firstDow = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array(firstDow).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  function navMonth(delta: number) {
    let m = viewMonth + delta;
    let y = viewYear;
    if (m < 0)  { m = 11; y--; }
    if (m > 11) { m = 0;  y++; }
    setViewMonth(m);
    setViewYear(y);
  }

  function selectDay(day: number) {
    const d = new Date(viewYear, viewMonth, day);
    d.setHours(0, 0, 0, 0);
    onChange(d);
  }

  const selKey   = value ? `${value.getFullYear()}-${value.getMonth()}-${value.getDate()}` : null;
  const todayKey = `${today.getFullYear()}-${today.getMonth()}-${today.getDate()}`;

  return (
    <View style={cal.root}>
      {/* Month navigation */}
      <View style={cal.nav}>
        <TouchableOpacity onPress={() => navMonth(-1)} hitSlop={10}>
          <Ionicons name="chevron-back" size={18} color="#0f172a" />
        </TouchableOpacity>
        <Text style={cal.monthLabel}>{MONTH_NAMES[viewMonth]} {viewYear}</Text>
        <TouchableOpacity onPress={() => navMonth(1)} hitSlop={10}>
          <Ionicons name="chevron-forward" size={18} color="#0f172a" />
        </TouchableOpacity>
      </View>

      {/* Day-of-week headers */}
      <View style={cal.row}>
        {DAY_HEADERS.map((h) => (
          <Text key={h} style={cal.dayHeader}>{h}</Text>
        ))}
      </View>

      {/* Day grid */}
      {chunk(cells, 7).map((week, wi) => (
        <View key={wi} style={cal.row}>
          {week.map((day, di) => {
            if (!day) return <View key={di} style={cal.cell} />;
            const k = `${viewYear}-${viewMonth}-${day}`;
            const isSel   = k === selKey;
            const isToday = k === todayKey;
            return (
              <TouchableOpacity
                key={di}
                style={[cal.cell, isSel && cal.cellSelected, isToday && !isSel && cal.cellToday]}
                onPress={() => selectDay(day)}
                activeOpacity={0.7}
              >
                <Text style={[cal.cellText, isSel && cal.cellTextSelected, isToday && !isSel && cal.cellTextToday]}>
                  {day}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      ))}

      {/* Clear */}
      {value && (
        <TouchableOpacity style={cal.clearRow} onPress={() => onChange(null)}>
          <Ionicons name="close-circle-outline" size={14} color="#64748b" />
          <Text style={cal.clearText}>Clear date</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

// ── TaskModal ─────────────────────────────────────────────────────────────────

export function TaskModal({ visible, editTask, existingCategories, onClose, onSave, onUpdate, onDelete }: Props) {
  const { height: screenHeight } = useWindowDimensions();
  const isEditMode = !!editTask;

  const [title, setTitle]         = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory]   = useState('');
  const [categoryFocused, setCategoryFocused] = useState(false);
  const [priority, setPriority]   = useState<TaskPriority>('medium');
  const [recurring, setRecurring] = useState<RecurringInterval>('none');
  const [dueDate, setDueDate]     = useState<Date | null>(null);
  const [loading, setLoading]     = useState(false);

  const categorySuggestions = useMemo(() => {
    if (!existingCategories || !category.trim() || !categoryFocused) return [];
    const q = category.toLowerCase();
    return existingCategories.filter(
      (c) => c.toLowerCase().includes(q) && c.toLowerCase() !== q.trim(),
    );
  }, [existingCategories, category, categoryFocused]);

  // Seed a stable key for the calendar so it re-initialises per task
  const [calendarKey, setCalendarKey] = useState('');

  useEffect(() => {
    if (!visible) return;
    if (editTask) {
      setTitle(editTask.title);
      setDescription(editTask.description ?? '');
      setCategory(
        Array.isArray(editTask.category)
          ? editTask.category.join(', ')
          : editTask.category ?? '',
      );
      setPriority(editTask.priority);
      setRecurring(editTask.recurring ?? 'none');
      setDueDate(editTask.dueDate ? editTask.dueDate.toDate() : null);
    } else {
      setTitle('');
      setDescription('');
      setCategory('');
      setPriority('medium');
      setRecurring('none');
      setDueDate(null);
    }
    setLoading(false);
    setCategoryFocused(false);
    setCalendarKey(editTask?.id ?? `new-${Date.now()}`);
  }, [visible, editTask]);

  const canSave = title.trim().length > 0 && !loading;

  const handleSave = async () => {
    if (!canSave) return;
    setLoading(true);
    try {
      const payload: Omit<Task, 'id'> = {
        title: title.trim(),
        description: description.trim(),
        category: category.trim(),
        priority,
        status: 'todo',
        createdAt: Timestamp.now(),
        pomodoroCount: editTask?.pomodoroCount ?? 0,
        recurring,
        ...(dueDate ? { dueDate: Timestamp.fromDate(dueDate) } : {}),
      };
      if (isEditMode && onUpdate) {
        await onUpdate(editTask!.id, payload);
      } else {
        await onSave(payload);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = () => {
    if (!editTask || !onDelete) return;
    Alert.alert('Delete Task', 'Permanently delete this task?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => onDelete(editTask.id) },
    ]);
  };

  const calInitDate = dueDate ?? new Date();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.kvWrapper}
        >
          <View style={[styles.sheet, { height: screenHeight * 0.93 }]}>

            {/* Header */}
            <View style={styles.dragHandle} />
            <View style={styles.header}>
              <Text style={styles.headerTitle}>{isEditMode ? 'Edit Task' : 'New Task'}</Text>
              <TouchableOpacity onPress={onClose} hitSlop={12}>
                <Ionicons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.scroll}
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {/* Title */}
              <Text style={styles.label}>Title *</Text>
              <TextInput
                style={styles.input}
                value={title}
                onChangeText={setTitle}
                placeholder="What needs to be done?"
                placeholderTextColor="#94a3b8"
                autoFocus
                returnKeyType="next"
                editable={!loading}
              />

              {/* Description */}
              <Text style={[styles.label, { marginTop: 14 }]}>Description</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={description}
                onChangeText={setDescription}
                placeholder="Add more detail…"
                placeholderTextColor="#94a3b8"
                multiline
                numberOfLines={3}
                returnKeyType="done"
                blurOnSubmit
                editable={!loading}
              />

              {/* Category */}
              <Text style={[styles.label, { marginTop: 14 }]}>Category</Text>
              <View>
                <TextInput
                  style={styles.input}
                  value={category}
                  onChangeText={(v) => { setCategory(v); setCategoryFocused(true); }}
                  onFocus={() => setCategoryFocused(true)}
                  onBlur={() => { setTimeout(() => setCategoryFocused(false), 150); }}
                  placeholder="e.g. Work, Personal…"
                  placeholderTextColor="#94a3b8"
                  returnKeyType="done"
                  editable={!loading}
                />
                {categoryFocused && categorySuggestions.length > 0 && (
                  <View style={styles.suggestionsBox}>
                    {categorySuggestions.map((s) => (
                      <TouchableOpacity
                        key={s}
                        style={styles.suggestionItem}
                        onPress={() => { setCategory(s); setCategoryFocused(false); }}
                      >
                        <Text style={styles.suggestionText}>{s}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>

              {/* Priority */}
              <Text style={[styles.label, { marginTop: 14 }]}>Priority</Text>
              <View style={styles.segmentRow}>
                {PRIORITIES.map((p) => {
                  const active = priority === p;
                  return (
                    <TouchableOpacity
                      key={p}
                      style={[styles.segment, active && { backgroundColor: PRIORITY_COLOR[p], borderColor: PRIORITY_COLOR[p] }]}
                      onPress={() => setPriority(p)}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                        {PRIORITY_LABEL[p]}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Recurring */}
              <Text style={[styles.label, { marginTop: 14 }]}>Repeat</Text>
              <View style={styles.segmentRow}>
                {RECURRING_OPTIONS.map(({ value, label }) => {
                  const active = recurring === value;
                  return (
                    <TouchableOpacity
                      key={value}
                      style={[styles.segment, active && styles.segmentActiveIndigo]}
                      onPress={() => setRecurring(value)}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                        {label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Due date calendar */}
              <View style={styles.calSection}>
                <Text style={styles.label}>
                  Due Date
                  {dueDate ? ` — ${MONTH_NAMES[dueDate.getMonth()]} ${dueDate.getDate()}, ${dueDate.getFullYear()}` : ''}
                </Text>
                <MiniCalendar
                  key={calendarKey}
                  value={dueDate}
                  onChange={setDueDate}
                  initDate={calInitDate}
                />
              </View>

            </ScrollView>

            {/* Actions */}
            <View style={styles.actions}>
              {isEditMode && onDelete && (
                <TouchableOpacity style={styles.deleteBtn} onPress={handleDelete} disabled={loading}>
                  <Ionicons name="trash-outline" size={18} color="#ef4444" />
                </TouchableOpacity>
              )}
              <TouchableOpacity style={styles.cancelBtn} onPress={onClose} disabled={loading}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, !canSave && styles.saveBtnDisabled]}
                onPress={handleSave}
                disabled={!canSave}
              >
                {loading
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={styles.saveBtnText}>{isEditMode ? 'Save' : 'Add Task'}</Text>
                }
              </TouchableOpacity>
            </View>

          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const INDIGO   = '#6366f1';
const SLATE_900 = '#0f172a';
const SLATE_500 = '#64748b';
const SLATE_200 = '#e2e8f0';
const SLATE_50  = '#f8fafc';

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  kvWrapper: { width: '100%' },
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
  dragHandle: { width: 36, height: 4, backgroundColor: SLATE_200, borderRadius: 2, alignSelf: 'center', marginTop: 12, marginBottom: 4 },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: SLATE_200,
  },
  headerTitle: { fontSize: 18, fontWeight: '700', color: SLATE_900 },
  scroll: { flex: 1 },
  scrollContent: { padding: 20, paddingBottom: 8 },

  label: { fontSize: 13, fontWeight: '600', color: SLATE_500, marginBottom: 8 },
  input: {
    borderWidth: 1.5, borderColor: SLATE_200, borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 15, color: SLATE_900, backgroundColor: SLATE_50,
  },
  textArea: { minHeight: 76, textAlignVertical: 'top' },

  segmentRow: { flexDirection: 'row', gap: 8 },
  segment: {
    flex: 1, paddingVertical: 9, borderRadius: 8,
    borderWidth: 1.5, borderColor: SLATE_200,
    alignItems: 'center', backgroundColor: '#fff',
  },
  segmentActiveIndigo: { backgroundColor: INDIGO, borderColor: INDIGO },
  segmentText: { fontSize: 12, fontWeight: '600', color: SLATE_500 },
  segmentTextActive: { color: '#fff' },

  suggestionsBox: {
    marginTop: 4,
    borderWidth: 1.5,
    borderColor: SLATE_200,
    borderRadius: 10,
    backgroundColor: '#fff',
    overflow: 'hidden',
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8 },
      default: { elevation: 4 },
    }),
  },
  suggestionItem: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  suggestionText: { fontSize: 14, color: SLATE_900 },

  calSection: { marginTop: 14 },

  actions: {
    flexDirection: 'row', gap: 8,
    padding: 16, paddingBottom: Platform.OS === 'ios' ? 32 : 16,
    borderTopWidth: 1, borderTopColor: SLATE_200,
  },
  deleteBtn: {
    width: 46, height: 46, borderRadius: 10,
    borderWidth: 1.5, borderColor: '#fee2e2',
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#fff8f8',
  },
  cancelBtn: { flex: 1, paddingVertical: 13, borderRadius: 10, borderWidth: 1.5, borderColor: SLATE_200, alignItems: 'center' },
  cancelText: { fontSize: 15, fontWeight: '600', color: SLATE_500 },
  saveBtn: { flex: 2, paddingVertical: 13, borderRadius: 10, backgroundColor: INDIGO, alignItems: 'center', justifyContent: 'center' },
  saveBtnDisabled: { opacity: 0.45 },
  saveBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
});

// ── Calendar styles ───────────────────────────────────────────────────────────

const CELL_SIZE = 36;

const cal = StyleSheet.create({
  root: {
    borderWidth: 1.5, borderColor: SLATE_200, borderRadius: 12,
    backgroundColor: SLATE_50, padding: 12, overflow: 'hidden',
  },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  monthLabel: { fontSize: 14, fontWeight: '700', color: SLATE_900 },
  row: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 4 },
  dayHeader: { width: CELL_SIZE, textAlign: 'center', fontSize: 11, fontWeight: '600', color: SLATE_500, paddingVertical: 2 },
  cell: { width: CELL_SIZE, height: CELL_SIZE, borderRadius: CELL_SIZE / 2, alignItems: 'center', justifyContent: 'center' },
  cellSelected: { backgroundColor: INDIGO },
  cellToday: { borderWidth: 1.5, borderColor: INDIGO },
  cellText: { fontSize: 13, color: SLATE_900 },
  cellTextSelected: { color: '#fff', fontWeight: '700' },
  cellTextToday: { color: INDIGO, fontWeight: '700' },
  clearRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 8, alignSelf: 'center' },
  clearText: { fontSize: 12, color: SLATE_500 },
});
