import { useCallback, useEffect, useState } from 'react';

/**
 * 밀키트 조리법 사진. 사진은 커서 localStorage 대신 기기 안의 IndexedDB 에 둔다.
 * 밀키트 이름(kitLabel)으로 묶어서, 냉장고에서 뺀 뒤 또 먹을 때도 다시 볼 수 있다.
 */
interface PhotoRecord {
  id: string;
  label: string;
  blob: Blob;
  addedAt: number;
}

const DB = 'nengbu-photos';
const STORE = 'kitPhotos';
const MAX_SIDE = 1600;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      const store = req.result.createObjectStore(STORE, { keyPath: 'id' });
      store.createIndex('label', 'label');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const req = run(t.objectStore(STORE));
    t.oncomplete = () => {
      db.close();
      resolve(req.result);
    };
    t.onerror = () => reject(t.error);
  });
}

/** 글씨가 읽힐 만큼만 남기고 줄여서 저장 공간을 아낀다 */
async function shrink(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.82));
    return blob ?? file;
  } catch {
    return file;
  }
}

export async function addKitPhotos(label: string, files: File[]): Promise<number> {
  let saved = 0;
  for (const file of files) {
    if (!file.type.startsWith('image/')) continue;
    const blob = await shrink(file);
    const rec: PhotoRecord = {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      label,
      blob,
      addedAt: Date.now(),
    };
    await tx('readwrite', (s) => s.put(rec));
    saved++;
  }
  window.dispatchEvent(new CustomEvent('kit-photos', { detail: label }));
  return saved;
}

export async function removeKitPhoto(label: string, id: string): Promise<void> {
  await tx('readwrite', (s) => s.delete(id));
  window.dispatchEvent(new CustomEvent('kit-photos', { detail: label }));
}

async function getKitPhotos(label: string): Promise<PhotoRecord[]> {
  const list = await tx<PhotoRecord[]>('readonly', (s) => s.index('label').getAll(label));
  return list.sort((a, b) => a.addedAt - b.addedAt);
}

/** 밀키트 사진 목록 (화면에 바로 쓸 수 있는 주소와 함께) */
export function useKitPhotos(label: string | null) {
  const [photos, setPhotos] = useState<Array<{ id: string; url: string }>>([]);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const on = (e: Event) => (e as CustomEvent).detail === label && setVersion((v) => v + 1);
    window.addEventListener('kit-photos', on);
    return () => window.removeEventListener('kit-photos', on);
  }, [label]);

  useEffect(() => {
    if (!label) return;
    let urls: string[] = [];
    let alive = true;
    getKitPhotos(label)
      .then((list) => {
        if (!alive) return;
        urls = list.map((p) => URL.createObjectURL(p.blob));
        setPhotos(list.map((p, i) => ({ id: p.id, url: urls[i]! })));
      })
      .catch(() => setPhotos([]));
    return () => {
      alive = false;
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [label, version]);

  const add = useCallback((files: File[]) => (label ? addKitPhotos(label, files) : Promise.resolve(0)), [label]);
  const remove = useCallback((id: string) => (label ? removeKitPhoto(label, id) : Promise.resolve()), [label]);
  return { photos, add, remove };
}
