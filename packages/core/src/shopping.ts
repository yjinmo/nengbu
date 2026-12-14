import { normalizeName } from './catalog';
import { recipeById } from './recipes';
import type { ISODate, Recipe, ShoppingItem, WeeklyPlan } from './types';

export interface ShoppingSuggestion {
  name: string;
  forRecipes: string[];
  /** 가장 먼저 필요한 날 */
  firstNeeded: ISODate;
}

/** 계획(오늘 이후)에서 사야 하는 재료 모음 */
export function shoppingFromPlan(
  plan: WeeklyPlan | null,
  recipes: Recipe[],
  today: ISODate,
): ShoppingSuggestion[] {
  if (!plan) return [];
  const map = new Map<string, ShoppingSuggestion>();
  for (const day of plan.days) {
    if (day.date < today) continue;
    for (const meal of day.meals) {
      const recipeName = recipeById(recipes, meal.recipeId)?.name ?? meal.recipeId;
      for (const name of meal.missing) {
        const s = map.get(name) ?? { name, forRecipes: [], firstNeeded: day.date };
        if (!s.forRecipes.includes(recipeName)) s.forRecipes.push(recipeName);
        map.set(name, s);
      }
    }
  }
  return [...map.values()].sort((a, b) => a.firstNeeded.localeCompare(b.firstNeeded));
}

/** 장보기 목록에 추가 (이미 있으면 메뉴 이름만 합친다) */
export function mergeShopping(
  list: ShoppingItem[],
  name: string,
  forRecipes: string[],
  makeId: () => string,
): ShoppingItem[] {
  const n = normalizeName(name);
  const idx = list.findIndex((i) => normalizeName(i.name) === n && !i.done);
  if (idx >= 0) {
    const cur = list[idx]!;
    const merged = { ...cur, forRecipes: [...new Set([...cur.forRecipes, ...forRecipes])] };
    return list.map((x, i) => (i === idx ? merged : x));
  }
  return [...list, { id: makeId(), name, forRecipes, done: false }];
}

/** 장바구니 공유용 글 (메신저·메모 앱에 붙여 넣기 좋게) */
export function shoppingShareText(items: ShoppingItem[], date: ISODate): string {
  const md = `${Number(date.slice(5, 7))}월 ${Number(date.slice(8))}일`;
  const lines = items.map((i) => `☐ ${i.name}${i.forRecipes.length ? ` (${i.forRecipes.join(', ')})` : ''}`);
  return [`[장보기 목록] ${md} · ${items.length}가지`, ...lines].join('\n');
}
