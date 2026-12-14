import { findCatalogEntry } from './catalog';
import { isKitItem, kitLabel } from './mealkit';
import type { Ingredient } from './types';

/** 카탈로그 키 → 그 키에 해당하는 냉장고 재료들 */
export type Pantry = Map<string, Ingredient[]>;

/**
 * 재료 이름 → 레시피에서 쓰는 재료 키.
 * 재료 사전에 있으면 대표 이름, 없으면 띄어쓰기만 정리한 이름 (나의 레시피에서 쓰는 재료).
 */
export function ingredientKey(name: string): string {
  return findCatalogEntry(name)?.key ?? name.trim().replace(/\s+/g, ' ');
}

export function buildPantry(inventory: Ingredient[]): Pantry {
  const pantry: Pantry = new Map();
  for (const item of inventory) {
    // 밀키트는 그 이름 자체가 재료 키 (메뉴 하나에 밀키트 하나)
    const key = isKitItem(item) ? kitLabel(item.name) : ingredientKey(item.name);
    if (!key) continue;
    const list = pantry.get(key) ?? [];
    list.push(item);
    pantry.set(key, list);
  }
  return pantry;
}

export function missingFor(required: string[], pantry: Pantry): string[] {
  return required.filter((k) => !pantry.has(k));
}
