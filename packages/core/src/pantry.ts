import { findCatalogEntry } from './catalog';
import { isKitItem, kitLabel } from './mealkit';
import type { Ingredient } from './types';

/** 카탈로그 키 → 그 키에 해당하는 냉장고 재료들 */
export type Pantry = Map<string, Ingredient[]>;

export function buildPantry(inventory: Ingredient[]): Pantry {
  const pantry: Pantry = new Map();
  for (const item of inventory) {
    // 밀키트는 그 이름 자체가 재료 키 (메뉴 하나에 밀키트 하나)
    const key = isKitItem(item) ? kitLabel(item.name) : findCatalogEntry(item.name)?.key;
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
