import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import type { Unsubscribe } from 'firebase/firestore';
import { db } from '../config/firebaseConfig';
import { LinkSection } from '../types';

const sectionsCol = (userId: string) =>
  collection(db, 'users', userId, 'link_sections');

export async function addLinkSection(
  userId: string,
  name: string,
  order: number,
): Promise<string> {
  const ref = await addDoc(sectionsCol(userId), { name, order });
  return ref.id;
}

export async function updateLinkSection(
  userId: string,
  sectionId: string,
  updates: Partial<Omit<LinkSection, 'id'>>,
): Promise<void> {
  await updateDoc(
    doc(db, 'users', userId, 'link_sections', sectionId),
    updates as Record<string, unknown>,
  );
}

export async function deleteLinkSection(
  userId: string,
  sectionId: string,
): Promise<void> {
  await deleteDoc(doc(db, 'users', userId, 'link_sections', sectionId));
}

export function subscribeToLinkSections(
  userId: string,
  callback: (sections: LinkSection[]) => void,
): Unsubscribe {
  const q = query(sectionsCol(userId), orderBy('order'));
  return onSnapshot(q, (snap) => {
    callback(
      snap.docs.map((d) => ({ id: d.id, ...d.data() } as LinkSection)),
    );
  });
}
