import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  onSnapshot,
  Unsubscribe,
} from 'firebase/firestore';
import { db } from '../config/firebaseConfig';
import { WorkLink } from '../types';

const linksCol = (userId: string) => collection(db, 'users', userId, 'links');

export async function addLink(
  userId: string,
  link: Omit<WorkLink, 'id'>,
): Promise<string> {
  const ref = await addDoc(linksCol(userId), link);
  return ref.id;
}

export async function updateLink(
  userId: string,
  linkId: string,
  updates: Partial<Omit<WorkLink, 'id'>>,
): Promise<void> {
  await updateDoc(
    doc(db, 'users', userId, 'links', linkId),
    updates as Record<string, unknown>,
  );
}

export async function deleteLink(userId: string, linkId: string): Promise<void> {
  await deleteDoc(doc(db, 'users', userId, 'links', linkId));
}

export async function getLinkById(userId: string, linkId: string): Promise<WorkLink | null> {
  const snap = await getDoc(doc(db, 'users', userId, 'links', linkId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() } as WorkLink;
}

/** Returns all root-level tiles (parentId === null) */
export async function getRootLinks(userId: string): Promise<WorkLink[]> {
  const q = query(linksCol(userId), where('parentId', '==', null));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as WorkLink));
}

/** Returns all child links inside a folder tile */
export async function getLinksInFolder(
  userId: string,
  parentId: string,
): Promise<WorkLink[]> {
  const q = query(linksCol(userId), where('parentId', '==', parentId));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as WorkLink));
}

/**
 * Search links by title, description, or tags.
 * Firestore doesn't support full-text search natively; this fetches all and
 * filters client-side — suitable for the expected small collection size.
 */
export async function searchLinks(userId: string, term: string): Promise<WorkLink[]> {
  const snap = await getDocs(linksCol(userId));
  const lower = term.toLowerCase();
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() } as WorkLink))
    .filter(
      (link) =>
        link.title.toLowerCase().includes(lower) ||
        link.description.toLowerCase().includes(lower) ||
        link.tags.some((tag) => tag.toLowerCase().includes(lower)),
    );
}

export function subscribeToLinks(
  userId: string,
  callback: (links: WorkLink[]) => void,
): Unsubscribe {
  return onSnapshot(linksCol(userId), (snap) => {
    callback(snap.docs.map((d) => ({ id: d.id, ...d.data() } as WorkLink)));
  });
}
