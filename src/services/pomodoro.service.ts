import {
  collection,
  doc,
  addDoc,
  deleteDoc,
  getDocs,
  query,
  orderBy,
  onSnapshot,
  increment,
  updateDoc,
  Unsubscribe,
} from 'firebase/firestore';
import { db } from '../config/firebaseConfig';
import { PomodoroSession } from '../types';

const sessionsCol = (userId: string) =>
  collection(db, 'users', userId, 'pomodoro_sessions');

export async function addPomodoroSession(
  userId: string,
  session: Omit<PomodoroSession, 'id'>,
): Promise<string> {
  const ref = await addDoc(sessionsCol(userId), session);

  // If this session is linked to a task, increment that task's pomodoroCount
  if (session.taskId) {
    await updateDoc(doc(db, 'users', userId, 'tasks', session.taskId), {
      pomodoroCount: increment(1),
    });
  }

  return ref.id;
}

export async function deletePomodoroSession(
  userId: string,
  sessionId: string,
): Promise<void> {
  await deleteDoc(doc(db, 'users', userId, 'pomodoro_sessions', sessionId));
}

export async function getPomodoroSessions(userId: string): Promise<PomodoroSession[]> {
  const q = query(sessionsCol(userId), orderBy('completedAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as PomodoroSession));
}

export function subscribeToPomodoroSessions(
  userId: string,
  callback: (sessions: PomodoroSession[]) => void,
): Unsubscribe {
  const q = query(sessionsCol(userId), orderBy('completedAt', 'desc'));
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map((d) => ({ id: d.id, ...d.data() } as PomodoroSession)));
  });
}
