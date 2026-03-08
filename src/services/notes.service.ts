import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  onSnapshot,
  Unsubscribe,
} from 'firebase/firestore';
import { db } from '../config/firebaseConfig';
import { StickyNote } from '../types';

const notesCol = (userId: string) => collection(db, 'users', userId, 'notes');

export async function addNote(
  userId: string,
  note: Omit<StickyNote, 'id'>,
): Promise<string> {
  const ref = await addDoc(notesCol(userId), note);
  return ref.id;
}

export async function updateNote(
  userId: string,
  noteId: string,
  updates: Partial<Omit<StickyNote, 'id'>>,
): Promise<void> {
  await updateDoc(
    doc(db, 'users', userId, 'notes', noteId),
    updates as Record<string, unknown>,
  );
}

export async function deleteNote(userId: string, noteId: string): Promise<void> {
  await deleteDoc(doc(db, 'users', userId, 'notes', noteId));
}

export function subscribeToNotes(
  userId: string,
  onUpdate: (notes: StickyNote[]) => void,
): Unsubscribe {
  return onSnapshot(
    query(notesCol(userId), orderBy('createdAt', 'asc')),
    (snap) => {
      onUpdate(snap.docs.map((d) => ({ id: d.id, ...d.data() } as StickyNote)));
    },
  );
}
