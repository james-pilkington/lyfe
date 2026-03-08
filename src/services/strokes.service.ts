import {
  collection,
  doc,
  addDoc,
  deleteDoc,
  query,
  orderBy,
  onSnapshot,
  Unsubscribe,
} from 'firebase/firestore';
import { db } from '../config/firebaseConfig';
import { DrawingStroke } from '../types';

const strokesCol = (userId: string) => collection(db, 'users', userId, 'strokes');

export async function addStroke(
  userId: string,
  stroke: Omit<DrawingStroke, 'id'>,
): Promise<string> {
  const ref = await addDoc(strokesCol(userId), stroke);
  return ref.id;
}

export async function deleteStroke(userId: string, strokeId: string): Promise<void> {
  await deleteDoc(doc(db, 'users', userId, 'strokes', strokeId));
}

export function subscribeToStrokes(
  userId: string,
  onUpdate: (strokes: DrawingStroke[]) => void,
): Unsubscribe {
  return onSnapshot(
    query(strokesCol(userId), orderBy('createdAt', 'asc')),
    (snap) => onUpdate(snap.docs.map((d) => ({ id: d.id, ...d.data() } as DrawingStroke))),
  );
}
