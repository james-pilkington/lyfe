import React, { useEffect, useMemo, useState } from 'react';
import {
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
import { Task, TaskPriority } from '../types';
import {
  addTask,
  updateTask,
  deleteTask,
  completeTask,
  uncompleteTask,
} from '../services/tasks.service';
import { TaskModal } from '../components/tasks/TaskModal';

// ── Config ────────────────────────────────────────────────────────────────────

const PRIORITY_COLOR: Record<TaskPriority, string> = { low: '#10b981', medium: '#f59e0b', high: '#ef4444' };
const PRIORITY_BG: Record<TaskPriority, string>    = { low: '#dcfce7', medium: '#fef3c7', high: '#fee2e2' };
const PRIORITY_LABEL: Record<TaskPriority, string> = { low: 'Low',    medium: 'Med',     high: 'High'   };

const CAT_PALETTE = ['#6366f1','#10b981','#f59e0b','#8b5cf6','#06b6d4','#ec4899','#ef4444','#84cc16','#f97316','#14b8a6'];

function categoryColor(cat: string): string {
  if (!cat) return '#94a3b8';
  let h = 0;
  for (let i = 0; i < cat.length; i++) h = (h * 31 + cat.charCodeAt(i)) & 0x7fffffff;
  return CAT_PALETTE[h % CAT_PALETTE.length];
}

const MONTH_ABBR = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatDueDate(ts?: Timestamp): { text: string; overdue: boolean } | null {
  if (!ts) return null;
  const d = ts.toDate();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.floor((d.getTime() - today.getTime()) / 86400000);
  if (diff < 0)  return { text: 'Overdue',   overdue: true  };
  if (diff === 0) return { text: 'Today',     overdue: false };
  if (diff === 1) return { text: 'Tomorrow',  overdue: false };
  return { text: `${MONTH_ABBR[d.getMonth()]} ${d.getDate()}`, overdue: false };
}

function categoryLabel(cat: string | string[]): string {
  return Array.isArray(cat) ? cat.join(', ') : cat;
}

/** Sort todo tasks: overdue → by date asc → no-date; within each group, high priority first */
function sortTodoTasks(tasks: Task[]): Task[] {
  const pv: Record<TaskPriority, number> = { high: 3, medium: 2, low: 1 };
  const withDue = tasks.filter((t) => t.dueDate).sort((a, b) => {
    const da = a.dueDate!.toMillis();
    const db = b.dueDate!.toMillis();
    if (da !== db) return da - db;
    return (pv[b.priority] ?? 0) - (pv[a.priority] ?? 0);
  });
  const noDue = tasks.filter((t) => !t.dueDate).sort((a, b) =>
    (pv[b.priority] ?? 0) - (pv[a.priority] ?? 0),
  );
  return [...withDue, ...noDue];
}

// ── Task row ─────────────────────────────────────────────────────────────────

function TaskRow({
  task,
  onComplete,
  onEdit,
}: {
  task: Task;
  onComplete: () => void;
  onEdit: () => void;
}) {
  const due = formatDueDate(task.dueDate);
  const cat = categoryLabel(task.category);
  const isDone = task.status === 'done';
  const isRecurring = task.recurring && task.recurring !== 'none';
  const catPrimary = Array.isArray(task.category) ? task.category[0] ?? '' : task.category;
  const catColor = categoryColor(catPrimary);

  return (
    <View style={styles.taskRow}>
      {/* Checkbox */}
      <TouchableOpacity style={styles.checkbox} onPress={onComplete} hitSlop={8} activeOpacity={0.6}>
        <View style={[styles.circle, isDone && styles.circleChecked]}>
          {isDone && <Ionicons name="checkmark" size={13} color="#fff" />}
        </View>
      </TouchableOpacity>

      {/* Content — tap to edit */}
      <TouchableOpacity style={styles.taskBody} onPress={onEdit} activeOpacity={0.6}>
        <View style={styles.titleRow}>
          <Text style={[styles.taskTitle, isDone && styles.taskTitleDone]} numberOfLines={2}>
            {task.title}
          </Text>
          {isRecurring && (
            <Ionicons name="repeat-outline" size={13} color="#94a3b8" style={{ marginLeft: 4 }} />
          )}
        </View>

        <View style={styles.metaRow}>
          {cat ? (
            <View style={[styles.catBadge, { backgroundColor: catColor + '22' }]}>
              <View style={[styles.catDot, { backgroundColor: catColor }]} />
              <Text style={[styles.catText, { color: catColor }]}>{cat}</Text>
            </View>
          ) : null}

          <View style={[styles.priorityBadge, { backgroundColor: PRIORITY_BG[task.priority] }]}>
            <Text style={[styles.priorityText, { color: PRIORITY_COLOR[task.priority] }]}>
              {PRIORITY_LABEL[task.priority]}
            </Text>
          </View>

          {due && (
            <Text style={[styles.dueText, due.overdue && styles.dueOverdue]}>
              {due.text}
            </Text>
          )}
        </View>
      </TouchableOpacity>
    </View>
  );
}

// ── ProductivityScreen ────────────────────────────────────────────────────────

export function ProductivityScreen() {
  const { user } = useAuth();
  const {
    activeTasks,
    completedTasks, completedLoading, hasMoreCompleted, loadMoreCompleted, resetCompleted,
  } = useData();

  const [showModal,         setShowModal]         = useState(false);
  const [editingTask,       setEditingTask]        = useState<Task | null>(null);
  const [completedExpanded, setCompletedExpanded]  = useState(false);

  // Load first page of completed tasks when section is first expanded
  useEffect(() => {
    if (completedExpanded && completedTasks.length === 0 && hasMoreCompleted) {
      loadMoreCompleted();
    }
  }, [completedExpanded]);

  // ── Handlers ──────────────────────────────────────────────────────────────

  function openAdd() {
    setEditingTask(null);
    setShowModal(true);
  }

  function openEdit(task: Task) {
    setEditingTask(task);
    setShowModal(true);
  }

  async function handleSave(task: Omit<Task, 'id'>) {
    if (!user) return;
    await addTask(user.uid, task);
    setShowModal(false);
  }

  async function handleUpdate(taskId: string, updates: Partial<Omit<Task, 'id'>>) {
    if (!user) return;
    await updateTask(user.uid, taskId, updates);
    setShowModal(false);
    setEditingTask(null);
  }

  function handleDelete(taskId: string) {
    if (!user) return;
    Alert.alert('Delete Task', 'Permanently delete this task?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteTask(user.uid, taskId);
          setShowModal(false);
          setEditingTask(null);
        },
      },
    ]);
  }

  async function handleToggleComplete(task: Task) {
    if (!user) return;
    if (task.status === 'done') {
      resetCompleted(); // invalidate paginated cache
      await uncompleteTask(user.uid, task.id);
    } else {
      await completeTask(user.uid, task);
      resetCompleted(); // task moved out of active → refresh completed list
    }
  }

  // ── Derived lists ─────────────────────────────────────────────────────────

  const existingCategories = useMemo(() => {
    const set = new Set<string>();
    for (const t of [...activeTasks, ...completedTasks]) {
      const cats = Array.isArray(t.category) ? t.category : [t.category];
      for (const c of cats) { if (c?.trim()) set.add(c.trim()); }
    }
    return Array.from(set).sort();
  }, [activeTasks, completedTasks]);

  const todoTasks = sortTodoTasks(activeTasks);
  const doneTasks = completedTasks;

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <View style={styles.root}>

      {/* ── Toolbar ─────────────────────────────────────────── */}
      <View style={styles.toolbar}>
        <Text style={styles.screenTitle}>Tasks</Text>
        <TouchableOpacity style={styles.addBtn} onPress={openAdd} activeOpacity={0.8}>
          <Ionicons name="add" size={18} color="#fff" />
          <Text style={styles.addBtnText}>New Task</Text>
        </TouchableOpacity>
      </View>

      {/* ── Task list ───────────────────────────────────────── */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, todoTasks.length === 0 && styles.scrollEmpty]}
        showsVerticalScrollIndicator={false}
      >

        {/* Empty state */}
        {activeTasks.length === 0 && completedTasks.length === 0 && (
          <View style={styles.emptyState}>
            <Ionicons name="checkmark-circle-outline" size={48} color="#cbd5e1" />
            <Text style={styles.emptyTitle}>No tasks yet</Text>
            <Text style={styles.emptyHint}>Tap "New Task" to add your first one.</Text>
          </View>
        )}

        {/* Active tasks */}
        {todoTasks.length > 0 && (
          <View style={styles.section}>
            {todoTasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                onComplete={() => handleToggleComplete(task)}
                onEdit={() => openEdit(task)}
              />
            ))}
          </View>
        )}

        {/* Completed section */}
        {(doneTasks.length > 0 || hasMoreCompleted) && (
          <View style={styles.section}>
            <TouchableOpacity
              style={styles.completedHeader}
              onPress={() => setCompletedExpanded((v) => !v)}
              activeOpacity={0.7}
            >
              <View style={styles.completedHeaderLeft}>
                <Ionicons name="checkmark-circle" size={16} color="#10b981" />
                <Text style={styles.completedHeaderText}>Completed</Text>
                {doneTasks.length > 0 && (
                  <View style={styles.completedCount}>
                    <Text style={styles.completedCountText}>{doneTasks.length}{hasMoreCompleted ? '+' : ''}</Text>
                  </View>
                )}
              </View>
              <Ionicons
                name={completedExpanded ? 'chevron-up' : 'chevron-down'}
                size={16}
                color="#64748b"
              />
            </TouchableOpacity>

            {completedExpanded && (
              <>
                {doneTasks.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    onComplete={() => handleToggleComplete(task)}
                    onEdit={() => openEdit(task)}
                  />
                ))}
                {hasMoreCompleted && (
                  <TouchableOpacity
                    style={styles.loadMoreBtn}
                    onPress={loadMoreCompleted}
                    disabled={completedLoading}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.loadMoreText}>
                      {completedLoading ? 'Loading…' : 'Load more'}
                    </Text>
                  </TouchableOpacity>
                )}
              </>
            )}
          </View>
        )}

      </ScrollView>

      {/* ── Modal ─────────────────────────────────────────────── */}
      <TaskModal
        visible={showModal}
        editTask={editingTask}
        existingCategories={existingCategories}
        onClose={() => { setShowModal(false); setEditingTask(null); }}
        onSave={handleSave}
        onUpdate={handleUpdate}
        onDelete={handleDelete}
      />

    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const INDIGO    = '#6366f1';
const SLATE_900 = '#0f172a';
const SLATE_500 = '#64748b';
const SLATE_400 = '#94a3b8';
const SLATE_200 = '#e2e8f0';

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f8fafc' },

  // Toolbar
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: SLATE_200,
  },
  screenTitle: { fontSize: 18, fontWeight: '700', color: SLATE_900 },
  addBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: INDIGO,
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10,
  },
  addBtnText: { fontSize: 14, fontWeight: '700', color: '#fff' },

  // Scroll
  scroll: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 40, gap: 4 },
  scrollEmpty: { flexGrow: 1 },

  // Empty state
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 80, gap: 10 },
  emptyTitle: { fontSize: 17, fontWeight: '600', color: SLATE_500 },
  emptyHint: { fontSize: 14, color: SLATE_400 },

  // Sections
  section: { gap: 4 },

  // Task row
  taskRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: SLATE_200,
    gap: 12,
  },

  // Checkbox
  checkbox: { paddingTop: 2 },
  circle: {
    width: 22, height: 22, borderRadius: 11,
    borderWidth: 2, borderColor: SLATE_400,
    alignItems: 'center', justifyContent: 'center',
  },
  circleChecked: { backgroundColor: '#10b981', borderColor: '#10b981' },

  // Task body
  taskBody: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 5 },
  taskTitle: { fontSize: 15, fontWeight: '600', color: SLATE_900, flex: 1, lineHeight: 20 },
  taskTitleDone: { textDecorationLine: 'line-through', color: SLATE_400 },

  // Meta row
  metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  catBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6 },
  catDot: { width: 6, height: 6, borderRadius: 3 },
  catText: { fontSize: 11, fontWeight: '600' },
  priorityBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  priorityText: { fontSize: 11, fontWeight: '700' },
  dueText: { fontSize: 11, color: SLATE_500, fontWeight: '500' },
  dueOverdue: { color: '#ef4444', fontWeight: '700' },

  // Completed section
  completedHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 10, paddingHorizontal: 4,
    marginTop: 8,
  },
  completedHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  completedHeaderText: { fontSize: 13, fontWeight: '700', color: SLATE_500, textTransform: 'uppercase', letterSpacing: 0.5 },
  completedCount: { backgroundColor: '#dcfce7', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 10 },
  completedCountText: { fontSize: 12, fontWeight: '700', color: '#10b981' },

  // Load more
  loadMoreBtn: {
    alignItems: 'center', paddingVertical: 12,
    borderRadius: 10, borderWidth: 1, borderColor: SLATE_200,
    marginTop: 4, backgroundColor: '#fff',
  },
  loadMoreText: { fontSize: 14, fontWeight: '600', color: SLATE_500 },
});
