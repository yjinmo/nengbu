import { hydrate } from './state';
import type { AppState } from './types';

/**
 * 플랫폼별 저장소 어댑터.
 * 웹: localStorage, 앱(Capacitor): @capacitor/preferences, React Native: AsyncStorage 등으로 구현.
 */
export interface StorageAdapter {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export const STORAGE_KEY = 'nengbu/state/v1';

export async function loadState(adapter: StorageAdapter): Promise<AppState> {
  try {
    const raw = await adapter.getItem(STORAGE_KEY);
    return hydrate(raw ? JSON.parse(raw) : null);
  } catch {
    return hydrate(null);
  }
}

export async function saveState(adapter: StorageAdapter, state: AppState): Promise<void> {
  await adapter.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function memoryAdapter(): StorageAdapter {
  const m = new Map<string, string>();
  return {
    getItem: async (k) => m.get(k) ?? null,
    setItem: async (k, v) => {
      m.set(k, v);
    },
  };
}
