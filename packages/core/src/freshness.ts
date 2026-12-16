import { diffDays } from './dates';
import type { BuiltinCategory, Category, FreshnessThresholds, Ingredient, ISODate, StorageType } from './types';

/** 보관 경과 일수 기본 기준 (이 일수 이상이면 '오래됨') */
export const DEFAULT_THRESHOLDS: Record<StorageType, Record<BuiltinCategory, number>> = {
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
    밀키트: 3,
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
    밀키트: 90,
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
    밀키트: 30,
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
  /** 유통기한으로 계산했는지 */
  byExpiry: boolean;
}

/** 남은 일수 → D-3 / D-day / D+2 */
export function ddayLabel(remaining: number): string {
  return remaining > 0 ? `D-${remaining}` : remaining === 0 ? 'D-day' : `D+${-remaining}`;
}

/** 유통기한이 있으면 이 일수 이하로 남았을 때 '곧' (D-3 부터) */
export const EXPIRY_SOON_DAYS = 3;

export function limitFor(
  thresholds: FreshnessThresholds,
  storage: StorageType,
  category: Category,
): number {
  const defaults: Record<string, number> = DEFAULT_THRESHOLDS[storage];
  // 직접 추가한 종류는 기준이 없으면 '기타' 기준을 쓴다
  return Math.max(1, thresholds[storage]?.[category] ?? defaults[category] ?? thresholds[storage]?.['기타'] ?? DEFAULT_THRESHOLDS[storage].기타);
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
  if (item.expiresAt) {
    // 유통기한이 있으면 그 날짜가 기준이다. 당일(D-day)까지는 먹을 수 있고 다음 날부터 지남
    const remaining = diffDays(today, item.expiresAt);
    const span = Math.max(1, diffDays(item.addedAt, item.expiresAt));
    const status: FreshnessStatus =
      remaining < 0 ? 'old' : remaining <= EXPIRY_SOON_DAYS ? 'soon' : 'ok';
    return { days, limit: span, remaining, status, ratio: Math.max(0, (span - remaining) / span), byExpiry: true };
  }
  const limit = limitFor(thresholds, item.storage, item.category);
  const status: FreshnessStatus =
    days >= limit ? 'old' : days >= limit - soonWindow(limit) ? 'soon' : 'ok';
  return { days, limit, remaining: limit - days, status, ratio: days / limit, byExpiry: false };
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

/** 이 일수 이하로 보관할 수 있는 재료는 금방 상하는 재료로 보고 자동으로 우선 소진 */
export const QUICK_SPOIL_DAYS = 3;

/** 금방 상하는 재료인지 (냉장·실온의 고기·해산물·두부 등) */
export function isQuickSpoil(item: Ingredient, thresholds: FreshnessThresholds): boolean {
  // 유통기한이 있으면 넣은 날부터 유통기한까지가 짧은 재료
  if (item.expiresAt) return diffDays(item.addedAt, item.expiresAt) <= QUICK_SPOIL_DAYS;
  return limitFor(thresholds, item.storage, item.category) <= QUICK_SPOIL_DAYS;
}

/** 우선 소진 재료인지: 직접 정했으면 그대로, 아니면 금방 상하는 재료면 자동 */
export function isPriority(item: Ingredient, thresholds: FreshnessThresholds): boolean {
  return item.priority ?? isQuickSpoil(item, thresholds);
}
