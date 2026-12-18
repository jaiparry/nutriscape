/**
 * Meal photos (web): shrunk and stored in IndexedDB, which has far more room
 * than localStorage. Entries store an `idb:<id>` reference.
 */
import { useEffect, useState } from 'react';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

const DB = 'nutriscape-photos';
const STORE = 'photos';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function savePhoto(uri: string): Promise<string> {
  const img = await ImageManipulator.manipulate(uri).resize({ width: 900 }).renderAsync();
  const out = await img.saveAsync({ compress: 0.72, format: SaveFormat.JPEG });
  const blob = await (await fetch(out.uri)).blob();
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  await tx('readwrite', (s) => s.put(blob, id));
  return `idb:${id}`;
}

export function deletePhoto(ref: string) {
  if (ref.startsWith('idb:')) tx('readwrite', (s) => s.delete(ref.slice(4))).catch(() => {});
}

const cache = new Map<string, string>();

export function usePhoto(ref?: string): string | undefined {
  const [uri, setUri] = useState<string | undefined>(ref && !ref.startsWith('idb:') ? ref : ref ? cache.get(ref) : undefined);
  useEffect(() => {
    if (!ref) return setUri(undefined);
    if (!ref.startsWith('idb:')) return setUri(ref);
    const hit = cache.get(ref);
    if (hit) return setUri(hit);
    let live = true;
    tx<Blob | undefined>('readonly', (s) => s.get(ref.slice(4)) as IDBRequest<Blob | undefined>).then((blob) => {
      if (!blob || !live) return;
      const url = URL.createObjectURL(blob);
      cache.set(ref, url);
      setUri(url);
    }).catch(() => {});
    return () => { live = false; };
  }, [ref]);
  return uri;
}
