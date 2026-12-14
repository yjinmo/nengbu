import { addDays, diffDays, monthOf } from './dates';
import { freshnessOf, isPriority } from './freshness';
import { buildPantry, missingFor, type Pantry } from './pantry';
import { isSeasonal, recipeById } from './recipes';
import { isKitRecipeId } from './mealkit';
import type {
  Ingredient,
  ISODate,
  MealSlot,
  PlanDay,
  PlannedMeal,
  Recipe,
  Settings,
  WeeklyPlan,
} from './types';

export const PLAN_DAYS = 7;
/** 재료를 사서 만드는 메뉴를 넣을 때 허용하는 최대 부족 재료 수 */
export const MAX_MISSING = 2;

export interface PlanContext {
  inventory: Ingredient[];
  recipes: Recipe[];
  settings: Settings;
}

interface History {
  /** 날짜별로 이미 고른 메뉴 */
  byDate: Map<ISODate, string[]>;
  count: Map<string, number>;
  /** 우선 소진 재료를 앞쪽 날짜에 쓰도록 하는 기준일 */
  start: ISODate;
  /** 뒤쪽 날짜에 이미 잡혀 있어 남겨 둘 밀키트 */
  reserved: Map<string, number>;
}

function newHistory(start: ISODate): History {
  return { byDate: new Map(), count: new Map(), start, reserved: new Map() };
}

function remember(h: History, date: ISODate, recipeId: string) {
  h.byDate.set(date, [...(h.byDate.get(date) ?? []), recipeId]);
  h.count.set(recipeId, (h.count.get(recipeId) ?? 0) + 1);
}

/** 같은 입력이면 같은 결과가 나오도록 하는 작은 해시 (0~1) */
function jitter(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000) / 1000;
}

function scoreRecipe(
  recipe: Recipe,
  date: ISODate,
  slot: MealSlot | undefined,
  pantry: Pantry,
  ctx: PlanContext,
  history: History,
  relaxed = false,
  mode: 'fridge' | 'recommend' = 'fridge',
): { score: number; missing: string[] } | null {
  const missing = missingFor(recipe.ingredients, pantry);
  const month = monthOf(date);
  const seasonal = isSeasonal(recipe, month);

  // 식단: 있는 재료로만 만들 수 있는 메뉴
  // 추천 식단: 1~2가지만 사면 되고 냉장고 재료를 하나 이상 쓰는 메뉴
  if (mode === 'fridge' && missing.length > 0) return null;
  if (mode === 'recommend') {
    if (missing.length === 0 || missing.length > MAX_MISSING) return null;
    if (missing.length === recipe.ingredients.length) return null;
  }
  // 어린이가 있으면 매운 메뉴는 빼고, 아이들이 잘 먹는 메뉴를 우선
  if (ctx.settings.kids && recipe.spicy) return null;
  // 제철 메뉴인데 제철이 아닌 달이면 제외
  if (recipe.months && !seasonal) return null;

  // 어제·오늘 이미 먹은 메뉴는 제외
  const today = history.byDate.get(date) ?? [];
  const yesterday = history.byDate.get(addDays(date, -1)) ?? [];
  if (today.includes(recipe.id)) return null;
  if (!relaxed && yesterday.includes(recipe.id)) return null;

  // 밀키트는 가진 개수만큼만 식단에 넣는다 (밀키트 하나 = 한 끼)
  const kit = recipe.kind === '밀키트';
  if (kit && mode === 'fridge') {
    const have = pantry.get(recipe.ingredients[0]!)?.length ?? 0;
    const planned = (history.count.get(recipe.id) ?? 0) + (history.reserved.get(recipe.id) ?? 0);
    if (planned >= have) return null;
  }

  let score = 100 - 15 * missing.length;
  // 일부러 사 둔 밀키트는 다른 메뉴보다 먼저 넣는다
  if (kit) score += 40;
  if (ctx.settings.kids && recipe.kid) score += 15;

  // 오래된 재료를 먼저 쓰도록
  let urgency = 0;
  const used = [...recipe.ingredients, ...(recipe.optional ?? [])];
  for (const key of used) {
    const items = pantry.get(key);
    if (!items) continue;
    const weight = recipe.ingredients.includes(key) ? 1 : 0.4;
    const worst = Math.max(
      ...items.map((i) => freshnessOf(i, date, ctx.settings.thresholds).ratio),
    );
    urgency += weight * Math.min(worst, 1.5);
  }
  score += urgency * 25;

  // 우선 소진 재료(직접 지정했거나 금방 상하는 재료)는 앞쪽 날짜에 먼저 쓴다
  const offset = Math.max(0, diffDays(history.start, date));
  let priorityHits = 0;
  for (const key of used) {
    const items = pantry.get(key);
    if (items?.some((i) => isPriority(i, ctx.settings.thresholds))) priorityHits += recipe.ingredients.includes(key) ? 1 : 0.5;
  }
  score += priorityHits * Math.max(5, 50 - 12 * offset);

  // 좋아하는 재료가 들어간 메뉴를 더 자주 (필수 재료 +35, 부재료 +10)
  const liked = ctx.settings.liked ?? [];
  if (liked.length) {
    for (const key of recipe.ingredients) if (liked.includes(key)) score += 35;
    for (const key of recipe.optional ?? []) if (liked.includes(key) && pantry.has(key)) score += 10;
  }
  // 있는 부재료를 많이 쓸수록 가산
  score += (recipe.optional ?? []).filter((k) => pantry.has(k)).length * 3;

  if (seasonal) score += mode === 'recommend' ? 30 : 15;
  if (slot && recipe.slots && !recipe.slots.includes(slot)) score -= 35;

  // 한 주에 같은 메뉴는 최대 2번
  const times = history.count.get(recipe.id) ?? 0;
  if (!relaxed && times >= 2) return null;
  score -= times * 45;
  const kinds = today
    .map((id) => recipeById(ctx.recipes, id)?.kind)
    .filter(Boolean);
  if (kinds.includes(recipe.kind)) score -= 12;

  score += jitter(`${recipe.id}|${date}|${slot}`) * 8;
  return { score, missing };
}

function pickMeal(
  date: ISODate,
  slot: MealSlot,
  pantry: Pantry,
  ctx: PlanContext,
  history: History,
): PlannedMeal | null {
  let best: { recipe: Recipe; score: number; missing: string[] } | null = null;
  // 먼저 다양성 규칙(이틀 연속 금지, 주 2회)을 지켜서 고르고,
  // 재료가 적어 후보가 없으면 규칙을 풀어 같은 메뉴라도 채운다
  for (const relaxed of [false, true]) {
    for (const recipe of ctx.recipes) {
      const r = scoreRecipe(recipe, date, slot, pantry, ctx, history, relaxed);
      if (r && (!best || r.score > best.score)) best = { recipe, ...r };
    }
    if (best) break;
  }
  if (!best) return null;
  return { slot, recipeId: best.recipe.id, missing: best.missing };
}

function orderedSlots(ctx: PlanContext): MealSlot[] {
  const order: MealSlot[] = ['아침', '점심', '저녁'];
  return order.filter((s) => ctx.settings.slots.includes(s));
}

/** startDate 부터 7일치 식단을 새로 만든다 */
export function generatePlan(ctx: PlanContext, startDate: ISODate): WeeklyPlan {
  const pantry = buildPantry(ctx.inventory);
  const history = newHistory(startDate);
  const days: PlanDay[] = [];
  for (let i = 0; i < PLAN_DAYS; i++) {
    const date = addDays(startDate, i);
    const meals: PlannedMeal[] = [];
    for (const slot of orderedSlots(ctx)) {
      const meal = pickMeal(date, slot, pantry, ctx, history);
      if (meal) {
        meals.push(meal);
        remember(history, date, meal.recipeId);
      }
    }
    days.push({ date, meals });
  }
  return { startDate, days };
}

/**
 * fromDate 이후(당일 포함) 식단을 현재 냉장고에 맞게 다시 맞춘다.
 * - fromDate 이전 날짜는 그대로 둔다.
 * - 여전히 만들 수 있는 메뉴는 유지하고, 재료가 빠져 못 만들게 된 메뉴만 교체한다.
 * - 끼니 설정이 바뀌어 비어 있는 끼니는 새로 채운다.
 * - keepValid 가 false 면 fromDate 이후를 모두 새로 짠다 (재료 추가·설정 변경 시).
 */
export function replanFrom(
  plan: WeeklyPlan,
  ctx: PlanContext,
  fromDate: ISODate,
  { keepValid = true }: { keepValid?: boolean } = {},
): WeeklyPlan {
  const pantry = buildPantry(ctx.inventory);
  const history = newHistory(fromDate);
  const slots = orderedSlots(ctx);
  // 뒤쪽 날짜에 남아 있을 밀키트 끼니는 앞에서 또 쓰지 않도록 미리 잡아 둔다
  if (keepValid)
    for (const day of plan.days)
      if (day.date >= fromDate)
        for (const m of day.meals)
          if (isKitRecipeId(m.recipeId) && slots.includes(m.slot) && pantry.has(recipeById(ctx.recipes, m.recipeId)?.ingredients[0] ?? ''))
            history.reserved.set(m.recipeId, (history.reserved.get(m.recipeId) ?? 0) + 1);

  const days = plan.days.map((day) => {
    if (day.date < fromDate) {
      day.meals.forEach((m) => remember(history, day.date, m.recipeId));
      return day;
    }
    const meals: PlannedMeal[] = [];
    for (const slot of slots) {
      const existing = day.meals.find((m) => m.slot === slot);
      const recipe = existing && recipeById(ctx.recipes, existing.recipeId);
      // 사용자가 고른 추천 식단은 새로 짤 때도 유지
      if ((keepValid || existing?.chosen) && existing && recipe) {
        const missing = missingFor(recipe.ingredients, pantry);
        // 원래 계획보다 부족한 재료가 늘지 않았으면 유지
        // 밀키트는 남은 개수보다 많이 잡혀 있으면 앞쪽 끼니부터 남긴다
        const kitLeft =
          recipe.kind !== '밀키트' ||
          existing.missing.length > 0 ||
          (history.count.get(recipe.id) ?? 0) < (pantry.get(recipe.ingredients[0]!)?.length ?? 0);
        const stillOk =
          kitLeft &&
          missing.every((k) => existing.missing.includes(k)) &&
          !(ctx.settings.kids && recipe.spicy);
        if (stillOk) {
          const r = history.reserved.get(existing.recipeId);
          if (r) history.reserved.set(existing.recipeId, r - 1);
          // 이번 변경으로 바뀐 메뉴만 표시하도록 이전 교체 표시는 지운다
          const kept: PlannedMeal = { slot, recipeId: existing.recipeId, missing };
          if (existing.chosen) kept.chosen = true;
          if (existing.again) kept.again = true;
          meals.push(kept);
          remember(history, day.date, kept.recipeId);
          continue;
        }
      }
      const fresh = pickMeal(day.date, slot, pantry, ctx, history);
      if (fresh) {
        if (keepValid && existing) fresh.replacedFrom = existing.recipeId;
        meals.push(fresh);
        remember(history, day.date, fresh.recipeId);
      }
    }
    return { date: day.date, meals };
  });
  return { ...plan, days };
}

/** 계획이 오늘을 포함하지 않으면 새 계획이 필요 */
export function planCoversDate(plan: WeeklyPlan | null, date: ISODate): boolean {
  if (!plan || plan.days.length === 0) return false;
  return plan.days[0]!.date <= date && date <= plan.days[plan.days.length - 1]!.date;
}

/** 한 끼를 다른 메뉴로 바꾼다 (현재 메뉴는 후보에서 제외) */
export function swapMeal(
  plan: WeeklyPlan,
  ctx: PlanContext,
  date: ISODate,
  slot: MealSlot,
): WeeklyPlan {
  const day = plan.days.find((d) => d.date === date);
  const current = day?.meals.find((m) => m.slot === slot);
  if (!day || !current) return plan;
  const pantry = buildPantry(ctx.inventory);
  const history = newHistory(plan.days[0]!.date);
  for (const d of plan.days)
    for (const m of d.meals) if (!(d.date === date && m.slot === slot)) remember(history, d.date, m.recipeId);
  const others = { ...ctx, recipes: ctx.recipes.filter((r) => r.id !== current.recipeId) };
  const next = pickMeal(date, slot, pantry, others, history);
  if (!next) return plan;
  return {
    ...plan,
    days: plan.days.map((d) =>
      d.date !== date ? d : { ...d, meals: d.meals.map((m) => (m.slot === slot ? next : m)) },
    ),
  };
}

export interface Recommendation {
  recipeId: string;
  /** 사야 하는 재료 */
  missing: string[];
  seasonal: boolean;
}

/**
 * 추천 식단: 재료를 1~2가지 사면 만들 수 있는 메뉴 (제철 우선).
 * 그날 식단에 이미 있는 메뉴와 이번 주에 고른 메뉴는 뺀다.
 */
export function recommendForDay(
  plan: WeeklyPlan,
  ctx: PlanContext,
  date: ISODate,
  count = 3,
  alreadyShown: string[] = [],
): Recommendation[] {
  const pantry = buildPantry(ctx.inventory);
  const history = newHistory(date);
  for (const d of plan.days) for (const m of d.meals) remember(history, d.date, m.recipeId);
  // 다른 날 이미 추천한 메뉴는 뒤로 미뤄 날마다 다른 메뉴가 보이게
  for (const id of alreadyShown) history.count.set(id, (history.count.get(id) ?? 0) + 1);
  const scored: Array<Recommendation & { score: number }> = [];
  for (const recipe of ctx.recipes) {
    const r = scoreRecipe(recipe, date, undefined, pantry, ctx, history, true, 'recommend');
    if (r) r.score -= (history.count.get(recipe.id) ?? 0) * 40;
    if (r)
      scored.push({
        recipeId: recipe.id,
        missing: r.missing,
        seasonal: isSeasonal(recipe, monthOf(date)),
        score: r.score,
      });
  }
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, count)
    .map(({ score: _score, ...rest }) => rest);
}

/** 추천 식단을 골라 그 끼니에 넣는다 */
export function chooseMeal(
  plan: WeeklyPlan,
  ctx: PlanContext,
  date: ISODate,
  slot: MealSlot,
  recipeId: string,
): WeeklyPlan {
  const recipe = recipeById(ctx.recipes, recipeId);
  if (!recipe) return plan;
  const missing = missingFor(recipe.ingredients, buildPantry(ctx.inventory));
  const meal: PlannedMeal = { slot, recipeId, missing, chosen: true };
  const order: MealSlot[] = ['아침', '점심', '저녁'];
  return {
    ...plan,
    days: plan.days.map((d) =>
      d.date !== date
        ? d
        : {
            ...d,
            meals: [...d.meals.filter((m) => m.slot !== slot), meal].sort(
              (a, b) => order.indexOf(a.slot) - order.indexOf(b.slot),
            ),
          },
    ),
  };
}

/** fromDate 이후 날짜별 추천 식단 (날마다 겹치지 않게 돌려 가며) */
export function recommendForWeek(
  plan: WeeklyPlan,
  ctx: PlanContext,
  fromDate: ISODate,
  perDay = 2,
): Map<ISODate, Recommendation[]> {
  const out = new Map<ISODate, Recommendation[]>();
  const shown: string[] = [];
  for (const d of plan.days) {
    if (d.date < fromDate) continue;
    const recs = recommendForDay(plan, ctx, d.date, perDay, shown);
    recs.forEach((r) => shown.push(r.recipeId));
    out.set(d.date, recs);
  }
  return out;
}

/**
 * 맛있었던 메뉴를 fromDate 이후(다음 날부터) 식단에 한 번 더 넣는다.
 * 그 메뉴가 이미 있거나 전날·다음 날에 있는 날은 피하고, 어울리는 끼니 중
 * 직접 고른 메뉴가 아닌 끼니를 바꾼다. 넣을 곳이 없으면 null.
 */
export function placeAgain(
  plan: WeeklyPlan,
  ctx: PlanContext,
  recipeId: string,
  fromDate: ISODate,
): { plan: WeeklyPlan; date: ISODate; slot: MealSlot } | null {
  const recipe = recipeById(ctx.recipes, recipeId);
  if (!recipe) return null;
  const slots = orderedSlots(ctx);
  const preferred = recipe.slots ? slots.filter((s) => recipe.slots!.includes(s)) : [];
  const slotOrder = [...preferred, ...slots.filter((s) => !preferred.includes(s))];
  const has = (date: ISODate) =>
    plan.days.find((d) => d.date === date)?.meals.some((m) => m.recipeId === recipeId) ?? false;
  const missing = missingFor(recipe.ingredients, buildPantry(ctx.inventory));

  for (const strict of [true, false]) {
    for (const day of plan.days) {
      if (day.date <= fromDate) continue;
      if (has(day.date)) continue;
      if (strict && (has(addDays(day.date, -1)) || has(addDays(day.date, 1)))) continue;
      const slot = slotOrder.find((s) => !day.meals.find((m) => m.slot === s)?.chosen);
      if (!slot) continue;
      const meal: PlannedMeal = { slot, recipeId, missing, chosen: true, again: true };
      const order: MealSlot[] = ['아침', '점심', '저녁'];
      const next: WeeklyPlan = {
        ...plan,
        days: plan.days.map((d) =>
          d.date !== day.date
            ? d
            : {
                ...d,
                meals: [...d.meals.filter((m) => m.slot !== slot), meal].sort(
                  (a, b) => order.indexOf(a.slot) - order.indexOf(b.slot),
                ),
              },
        ),
      };
      return { plan: next, date: day.date, slot };
    }
  }
  return null;
}
