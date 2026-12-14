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
const TEXTS = 'kitTexts';
const MAX_SIDE = 1600;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 2);
    req.onupgradeneeded = (e) => {
      const db = req.result;
      if (e.oldVersion < 1) db.createObjectStore(STORE, { keyPath: 'id' }).createIndex('label', 'label');
      // 사진에서 읽어 낸 조리법 글자 (밀키트 이름별 하나)
      if (e.oldVersion < 2) db.createObjectStore(TEXTS, { keyPath: 'label' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(
  mode: IDBTransactionMode,
  run: (s: IDBObjectStore) => IDBRequest<T>,
  store = STORE,
): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const req = run(t.objectStore(store));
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

/** 사진을 줄여서 저장하고, 저장한 사진(글자 읽기에 쓸 수 있게)을 돌려준다 */
export async function addKitPhotos(label: string, files: File[]): Promise<Blob[]> {
  const saved: Blob[] = [];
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
    saved.push(blob);
  }
  window.dispatchEvent(new CustomEvent('kit-photos', { detail: label }));
  return saved;
}

export async function removeKitPhoto(label: string, id: string): Promise<void> {
  await tx('readwrite', (s) => s.delete(id));
  window.dispatchEvent(new CustomEvent('kit-photos', { detail: label }));
}

export async function getKitText(label: string): Promise<string> {
  const rec = await tx<{ label: string; text: string } | undefined>('readonly', (s) => s.get(label), TEXTS);
  return rec?.text ?? '';
}

export async function setKitText(label: string, text: string): Promise<void> {
  const t = text.trim();
  if (t) await tx('readwrite', (s) => s.put({ label, text: t, updatedAt: Date.now() }), TEXTS);
  else await tx('readwrite', (s) => s.delete(label), TEXTS);
  window.dispatchEvent(new CustomEvent('kit-photos', { detail: label }));
}

export async function getKitPhotos(label: string): Promise<PhotoRecord[]> {
  const list = await tx<PhotoRecord[]>('readonly', (s) => s.index('label').getAll(label));
  return list.sort((a, b) => a.addedAt - b.addedAt);
}

/** 글자 읽기 진행 상황 (밀키트 이름 → 0~1). 창을 닫았다 열어도 이어서 보인다. */
const running = new Map<string, number>();
const emitOcr = (label: string) => window.dispatchEvent(new CustomEvent('kit-ocr', { detail: label }));

/**
 * 사진 속 조리법 글자를 읽어 텍스트로 저장한다.
 * append 면 이미 저장한 글자 뒤에 붙이고, 아니면 새로 바꾼다. 읽은 글자를 돌려준다.
 */
export async function readKitText(label: string, blobs: Blob[], { append = false } = {}): Promise<string> {
  if (running.has(label) || blobs.length === 0) return '';
  running.set(label, 0);
  emitOcr(label);
  try {
    const { readTextFromPhotos } = await import('./ocr');
    const text = await readTextFromPhotos(blobs, (ratio) => {
      running.set(label, ratio);
      emitOcr(label);
    });
    const prev = append ? await getKitText(label) : '';
    if (text || !append) await setKitText(label, [prev, text].filter(Boolean).join('\n\n'));
    return text;
  } finally {
    running.delete(label);
    emitOcr(label);
  }
}

/** 밀키트 사진 목록 (화면에 바로 쓸 수 있는 주소와 함께) */
export function useKitPhotos(label: string | null) {
  const [photos, setPhotos] = useState<Array<{ id: string; url: string; blob: Blob }>>([]);
  const [text, setText] = useState('');
  const [ocr, setOcr] = useState<number | null>(label ? (running.get(label) ?? null) : null);

  useEffect(() => {
    const on = (e: Event) => {
      if ((e as CustomEvent).detail === label) setOcr(running.has(label!) ? running.get(label!)! : null);
    };
    window.addEventListener('kit-ocr', on);
    return () => window.removeEventListener('kit-ocr', on);
  }, [label]);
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
        setPhotos(list.map((p, i) => ({ id: p.id, url: urls[i]!, blob: p.blob })));
      })
      .catch(() => setPhotos([]));
    getKitText(label)
      .then((t) => alive && setText(t))
      .catch(() => setText(''));
    return () => {
      alive = false;
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [label, version]);

  const add = useCallback(
    (files: File[]) => (label ? addKitPhotos(label, files) : Promise.resolve([] as Blob[])),
    [label],
  );
  const remove = useCallback((id: string) => (label ? removeKitPhoto(label, id) : Promise.resolve()), [label]);
  const saveText = useCallback((t: string) => (label ? setKitText(label, t) : Promise.resolve()), [label]);
  const readText = useCallback(
    () => (label ? readKitText(label, photos.map((p) => p.blob)) : Promise.resolve('')),
    [label, photos],
  );
  return { label, photos, text, ocr, add, remove, saveText, readText };
}
