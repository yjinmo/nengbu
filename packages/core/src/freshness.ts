import { diffDays } from './dates';
import type { Category, FreshnessThresholds, Ingredient, ISODate, StorageType } from './types';

/** 보관 경과 일수 기본 기준 (이 일수 이상이면 '오래됨') */
export const DEFAULT_THRESHOLDS: FreshnessThresholds = {
  fridge: {
    채소: 7,
    과일: 7,
    육류: 3,
    해산물: 2,
    '달걀·유제품': 14,
    '두부·콩': 5,
    '김치·반찬': 30,
    가공식품: 14,
    '곡류·면': 30,
    기타: 7,
  },
  freezer: {
    채소: 60,
    과일: 90,
    육류: 90,
    해산물: 60,
    '달걀·유제품': 60,
    '두부·콩': 60,
    '김치·반찬': 90,
    가공식품: 90,
    '곡류·면': 90,
    기타: 60,
  },
  room: {
    채소: 14,
    과일: 5,
    육류: 1,
    해산물: 1,
    '달걀·유제품': 7,
    '두부·콩': 1,
    '김치·반찬': 3,
    가공식품: 90,
    '곡류·면': 180,
    기타: 14,
  },
};

export type FreshnessStatus = 'ok' | 'soon' | 'old';

export interface Freshness {
  /** 입력 후 지난 일수 */
  days: number;
  /** 기준 일수 */
  limit: number;
  /** 기준까지 남은 일수 (음수면 지남) */
  remaining: number;
  status: FreshnessStatus;
  /** 0 ~ 1+ : 기준 대비 경과 비율 */
  ratio: number;
}

export function limitFor(
  thresholds: FreshnessThresholds,
  storage: StorageType,
  category: Category,
): number {
  return Math.max(1, thresholds[storage]?.[category] ?? DEFAULT_THRESHOLDS[storage][category]);
}

/** 기준 일수의 약 30%(최소 1일) 전부터 '곧 오래됨' */
export function soonWindow(limit: number): number {
  return Math.max(1, Math.round(limit * 0.3));
}

export function freshnessOf(
  item: Ingredient,
  today: ISODate,
  thresholds: FreshnessThresholds,
): Freshness {
  const days = Math.max(0, diffDays(item.addedAt, today));
  const limit = limitFor(thresholds, item.storage, item.category);
  const status: FreshnessStatus =
    days >= limit ? 'old' : days >= limit - soonWindow(limit) ? 'soon' : 'ok';
  return { days, limit, remaining: limit - days, status, ratio: days / limit };
}

/** 오래됐거나 곧 오래될 재료 (오래된 순) */
export function freshnessAlerts(
  inventory: Ingredient[],
  today: ISODate,
  thresholds: FreshnessThresholds,
): Array<{ item: Ingredient; freshness: Freshness }> {
  return inventory
    .map((item) => ({ item, freshness: freshnessOf(item, today, thresholds) }))
    .filter((x) => x.freshness.status !== 'ok')
    .sort((a, b) => b.freshness.ratio - a.freshness.ratio);
}
