import type { Action, AppState } from '@nengbu/core';

export type Dispatch = (action: Action) => AppState;

export interface ViewProps {
  state: AppState;
  today: string;
  dispatch: Dispatch;
  notify: (msg: string) => void;
  goTo: (tab: 'fridge' | 'plan' | 'again' | 'season' | 'settings') => void;
  showRecipe: (recipeId: string) => void;
  /** 재료 넣기 창 열기 */
  openAdd: () => void;
}

export function formatDate(iso: string): string {
  return `${Number(iso.slice(5, 7))}월 ${Number(iso.slice(8))}일`;
}

/** 받침 유무에 따라 을/를 */
export function eulReul(word: string): string {
  const c = word.charCodeAt(word.length - 1);
  if (c < 0xac00 || c > 0xd7a3) return `${word}을(를)`;
  return (c - 0xac00) % 28 ? `${word}을` : `${word}를`;
}

/** 받침 유무에 따라 은/는 */
export function eunNeun(word: string): string {
  const c = word.charCodeAt(word.length - 1);
  if (c < 0xac00 || c > 0xd7a3) return `${word}은(는)`;
  return (c - 0xac00) % 28 ? `${word}은` : `${word}는`;
}
