import { useCallback, useEffect, useRef, useState } from 'react';
import {
  initialState,
  loadState,
  reduce,
  RECIPES,
  saveState,
  toISODate,
  type Action,
  type AppState,
  type StorageAdapter,
} from '@nengbu/core';

/** 웹용 저장소. 앱(Capacitor)으로 감쌀 때는 @capacitor/preferences 어댑터로 바꾸면 된다. */
const webStorage: StorageAdapter = {
  getItem: async (k) => localStorage.getItem(k),
  setItem: async (k, v) => localStorage.setItem(k, v),
};

const makeId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export function useToday(): string {
  const [today, setToday] = useState(() => toISODate(new Date()));
  useEffect(() => {
    const check = () => setToday(toISODate(new Date()));
    const timer = setInterval(check, 60_000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);
  return today;
}

export function useAppState(today: string) {
  const [state, setState] = useState<AppState>(initialState);
  const [ready, setReady] = useState(false);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    loadState(webStorage).then((s) => {
      setState(reduce(s, { type: 'ensurePlan' }, { today, recipes: RECIPES, makeId }));
      setReady(true);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 날짜가 바뀌어 계획 기간이 끝나면 새로 짠다
  useEffect(() => {
    if (ready) setState((s) => reduce(s, { type: 'ensurePlan' }, { today, recipes: RECIPES, makeId }));
  }, [today, ready]);

  useEffect(() => {
    if (ready) void saveState(webStorage, state);
  }, [state, ready]);

  /** 상태를 바꾸고 바뀐 결과를 돌려준다 (토스트 문구 계산용) */
  const dispatch = useCallback(
    (action: Action): AppState => {
      const next = reduce(stateRef.current, action, { today, recipes: RECIPES, makeId });
      stateRef.current = next;
      setState(next);
      return next;
    },
    [today],
  );

  return { state, ready, dispatch };
}
