import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  deleteField,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  Unsubscribe,
} from 'firebase/firestore';
import { db } from '../config/firebaseConfig';
import { Task, RecurringInterval } from '../types';

const tasksCol = (userId: string) => collection(db, 'users', userId, 'tasks');

export async function addTask(
  userId: string,
  task: Omit<Task, 'id'>,
): Promise<string> {
  const ref = await addDoc(tasksCol(userId), task);
  return ref.id;
}

export async function updateTask(
  userId: string,
  taskId: string,
  updates: Partial<Omit<Task, 'id'>>,
): Promise<void> {
  await updateDoc(doc(db, 'users', userId, 'tasks', taskId), updates as Record<string, unknown>);
}

export async function deleteTask(userId: string, taskId: string): Promise<void> {
  await deleteDoc(doc(db, 'users', userId, 'tasks', taskId));
}

export async function getTaskById(userId: string, taskId: string): Promise<Task | null> {
  const snap = await getDoc(doc(db, 'users', userId, 'tasks', taskId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() } as Task;
}

export async function getTasks(userId: string): Promise<Task[]> {
  const snap = await getDocs(tasksCol(userId));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Task));
}

export async function getTasksByStatus(userId: string, status: Task['status']): Promise<Task[]> {
  const q = query(tasksCol(userId), where('status', '==', status));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Task));
}

export async function getTasksDueToday(userId: string): Promise<Task[]> {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date();
  endOfDay.setHours(23, 59, 59, 999);

  const q = query(
    tasksCol(userId),
    where('dueDate', '>=', startOfDay),
    where('dueDate', '<=', endOfDay),
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Task));
}

export function subscribeToTasks(userId: string, callback: (tasks: Task[]) => void): Unsubscribe {
  return onSnapshot(tasksCol(userId), (snap) => {
    callback(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Task)));
  });
}

export async function markTaskComplete(userId: string, taskId: string): Promise<void> {
  await updateDoc(doc(db, 'users', userId, 'tasks', taskId), {
    status: 'done',
    completedAt: serverTimestamp(),
  });
}

function getNextDueDate(from: Date, interval: RecurringInterval): Date {
  const d = new Date(from);
  d.setHours(0, 0, 0, 0);
  if (interval === 'daily')   d.setDate(d.getDate() + 1);
  if (interval === 'weekly')  d.setDate(d.getDate() + 7);
  if (interval === 'monthly') d.setMonth(d.getMonth() + 1);
  return d;
}

/** Marks a task done and, if it's recurring, spawns the next occurrence. */
export async function completeTask(userId: string, task: Task): Promise<void> {
  await updateDoc(doc(db, 'users', userId, 'tasks', task.id), {
    status: 'done',
    completedAt: serverTimestamp(),
  });

  if (task.recurring && task.recurring !== 'none') {
    const base = task.dueDate ? task.dueDate.toDate() : new Date();
    const nextDue = getNextDueDate(base, task.recurring);
    await addDoc(tasksCol(userId), {
      title: task.title,
      description: task.description ?? '',
      category: task.category ?? '',
      priority: task.priority,
      status: 'todo',
      createdAt: Timestamp.now(),
      pomodoroCount: 0,
      recurring: task.recurring,
      dueDate: Timestamp.fromDate(nextDue),
    });
  }
}

/** Moves a completed task back to todo and clears completedAt. */
export async function uncompleteTask(userId: string, taskId: string): Promise<void> {
  await updateDoc(doc(db, 'users', userId, 'tasks', taskId), {
    status: 'todo',
    completedAt: deleteField(),
  });
}
