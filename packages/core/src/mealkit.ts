import type { Ingredient, Recipe } from './types';

/** 밀키트: 냉장고에 넣으면 그 자체로 한 끼 식단이 된다 */
export const MEAL_KIT = '밀키트' as const;
export const KIT_PREFIX = 'kit:';

/** 표시용 이름. "부대찌개" → "부대찌개 밀키트" (이미 밀키트가 들어 있으면 그대로) */
export function kitLabel(name: string): string {
  const t = name.trim().replace(/\s+/g, ' ');
  return t.includes(MEAL_KIT) ? t : `${t} ${MEAL_KIT}`;
}

export function isKitItem(item: Pick<Ingredient, 'category'>): boolean {
  return item.category === MEAL_KIT;
}

export function isKitRecipeId(id: string): boolean {
  return id.startsWith(KIT_PREFIX);
}

/** 밀키트 하나 = 메뉴 하나. 재료는 밀키트 자신뿐이다. */
export function kitRecipe(name: string): Recipe {
  const label = kitLabel(name);
  return {
    id: `${KIT_PREFIX}${label}`,
    name: label,
    kind: MEAL_KIT,
    ingredients: [label],
    slots: ['점심', '저녁'],
  };
}

/** 냉장고에 있는 밀키트로 만든 메뉴들 (같은 이름은 하나로) */
export function kitRecipes(inventory: Ingredient[]): Recipe[] {
  const seen = new Map<string, Recipe>();
  for (const item of inventory) {
    if (!isKitItem(item)) continue;
    const r = kitRecipe(item.name);
    if (!seen.has(r.id)) seen.set(r.id, r);
  }
  return [...seen.values()];
}
