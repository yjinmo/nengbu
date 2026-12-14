import { findCatalogEntry } from './catalog';
import type { Ingredient } from './types';

/** 카탈로그 키 → 그 키에 해당하는 냉장고 재료들 */
export type Pantry = Map<string, Ingredient[]>;

export function buildPantry(inventory: Ingredient[]): Pantry {
  const pantry: Pantry = new Map();
  for (const item of inventory) {
    const entry = findCatalogEntry(item.name);
    if (!entry) continue;
    const list = pantry.get(entry.key) ?? [];
    list.push(item);
    pantry.set(entry.key, list);
  }
  return pantry;
}

export function missingFor(required: string[], pantry: Pantry): string[] {
  return required.filter((k) => !pantry.has(k));
}
