import { CATALOG, findCatalogEntry, normalizeName } from './catalog';
import { addDays } from './dates';
import { DEFAULT_THRESHOLDS } from './freshness';
import { chooseMeal, generatePlan, placeAgain, planCoversDate, replanFrom, swapMeal, type PlanContext } from './planner';
import { mergeShopping } from './shopping';
import { kitRecipes, MEAL_KIT } from './mealkit';
import { CATEGORIES } from './types';
import type {
  AppState,
  CustomName,
  Favorite,
  Category,
  FreshnessThresholds,
  Ingredient,
  ISODate,
  MealSlot,
  Recipe,
  Settings,
  StorageType,
} from './types';

const cloneThresholds = (): FreshnessThresholds =>
  JSON.parse(JSON.stringify(DEFAULT_THRESHOLDS)) as FreshnessThresholds;

export function defaultSettings(): Settings {
  return {
    slots: ['아침', '점심', '저녁'],
    thresholds: cloneThresholds(),
    allowShopping: true,
    kids: false,
    liked: [],
    customCategories: [],
  };
}

/** 기본 종류 + 설정에서 추가한 종류 */
export function allCategories(settings: Pick<Settings, 'customCategories'>): Category[] {
  return [...CATEGORIES, ...(settings.customCategories ?? [])];
}

/** 재료 종류 이름 정리 (앞뒤·연속 공백) */
export function cleanCategoryName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').slice(0, 20);
}

/** 재료에서 고칠 수 있는 값 */
export interface IngredientPatch {
  name?: string;
  category?: Category;
  storage?: StorageType;
  addedAt?: ISODate;
  /** 빈 문자열이면 유통기한을 지운다 */
  expiresAt?: ISODate | '';
  memo?: string;
}

const isISODate = (v: unknown): v is ISODate => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

export function initialState(): AppState {
  return {
    version: 1,
    inventory: [],
    plan: null,
    settings: defaultSettings(),
    shopping: [],
    nextWeek: [],
    customNames: [],
    favorites: [],
    myRecipes: [],
  };
}

export type Action =
  | { type: 'ensurePlan' }
  | { type: 'addIngredient'; name: string; category: Category; storage: StorageType; memo?: string; expiresAt?: ISODate }
  | { type: 'removeIngredient'; id: string }
  /** 넣은 재료의 이름·종류·보관·넣은 날짜·메모 고치기 */
  | { type: 'updateIngredient'; id: string; patch: IngredientPatch }
  /** 설정에서 재료 종류 추가 */
  | { type: 'addCategory'; name: string }
  /** 직접 추가한 재료 종류 지우기 (그 종류 재료는 '기타'로) */
  | { type: 'removeCategory'; name: string }
  /** 우선 소진 지정 (null 이면 자동으로 되돌림) */
  | { type: 'setPriority'; id: string; priority: boolean | null }
  | { type: 'regeneratePlan' }
  | { type: 'swapMeal'; date: ISODate; slot: MealSlot }
  /** 추천 식단을 골라 끼니에 넣기 */
  | { type: 'chooseMeal'; date: ISODate; slot: MealSlot; recipeId: string }
  /** 맛있었던 메뉴를 이번 주 식단에 한 번 더 */
  | { type: 'againThisWeek'; recipeId: string }
  /** 맛있었던 메뉴를 다음 주 식단에 넣기 */
  | { type: 'againNextWeek'; recipeId: string }
  | { type: 'removeNextWeek'; recipeId: string }
  /** 재료 좋아요 켜기/끄기 (빼고 다시 넣어도 유지) */
  | { type: 'toggleLiked'; name: string }
  /** 또 먹기 목록에 저장 (이미 있으면 횟수를 늘리고, 메모가 있으면 바꿈) */
  | { type: 'saveFavorite'; recipeId: string; memo?: string }
  | { type: 'updateFavoriteMemo'; recipeId: string; memo: string }
  | { type: 'removeFavorite'; recipeId: string }
  /** 자동완성에 추가된 내 재료 이름 지우기 */
  | { type: 'removeCustomName'; name: string }
  /** 끼니 비우기 */
  | { type: 'clearMeal'; date: ISODate; slot: MealSlot }
  | { type: 'updateSettings'; patch: Partial<Settings> }
  | { type: 'resetThresholds' }
  | { type: 'addShopping'; name: string; forRecipes: string[] }
  | { type: 'toggleShopping'; id: string }
  | { type: 'removeShopping'; id: string }
  | { type: 'clearDoneShopping' }
  /** 사야 함으로 나온 재료가 사실 집에 있을 때: 냉장고에 넣고 장보기 목록에서 뺀다 */
  | { type: 'haveIngredient'; name: string; storage?: StorageType }
  /** 장본 재료를 냉장고에 넣기 */
  | { type: 'shoppingToFridge'; id: string; storage?: StorageType }
  /** 체크한 장바구니 항목을 한꺼번에 냉장고로 */
  | { type: 'doneShoppingToFridge' }
  /** 나의 레시피 추가 (같은 id 면 고치기) */
  | { type: 'saveMyRecipe'; recipe: Recipe }
  | { type: 'removeMyRecipe'; id: string };

export interface ReduceEnv {
  today: ISODate;
  recipes: Recipe[];
  makeId: () => string;
}

const ctxOf = (s: AppState, recipes: Recipe[]): PlanContext => ({
  inventory: s.inventory,
  // 냉장고의 밀키트는 그 자체로 메뉴가 된다
  recipes: [...recipes, ...s.myRecipes, ...kitRecipes(s.inventory)],
  settings: s.settings,
});

/**
 * 재료·설정이 바뀐 뒤 오늘 이후 계획을 맞춘다. 지난 날짜는 그대로 둔다.
 * mode 'repair': 못 만들게 된 메뉴만 교체 (재료를 뺐을 때)
 * mode 'rebuild': 오늘 이후를 새로 짠다 (재료를 넣었거나 설정을 바꿨을 때)
 */
function syncPlan(s: AppState, env: ReduceEnv, mode: 'repair' | 'rebuild'): AppState {
  const ctx = ctxOf(s, env.recipes);
  if (!planCoversDate(s.plan, env.today)) return newWeek(s, env);
  return { ...s, plan: replanFrom(s.plan!, ctx, env.today, { keepValid: mode === 'repair' }) };
}

/** 재료 사전 이름과 정확히 같지 않은 새 이름이면 자동완성용으로 기억 (같은 이름은 종류·보관만 갱신) */
function rememberName(list: CustomName[], item: Ingredient): CustomName[] {
  const n = normalizeName(item.name);
  if (CATALOG_NAMES.has(n)) return list;
  const entry: CustomName = { name: item.name, category: item.category, storage: item.storage };
  const rest = list.filter((c) => normalizeName(c.name) !== n);
  return [entry, ...rest].slice(0, 300);
}

const CATALOG_NAMES = new Set(
  CATALOG.flatMap((c) => [c.key, ...(c.aliases ?? [])]).map((x) => normalizeName(x)),
);

/** 새 주 식단을 짜고, 다음 주에 먹기로 한 메뉴를 넣는다 */
function newWeek(s: AppState, env: ReduceEnv): AppState {
  const ctx = ctxOf(s, env.recipes);
  let plan = generatePlan(ctx, env.today);
  for (const id of s.nextWeek) {
    const placed = placeAgain(plan, ctx, id, addDays(env.today, -1));
    if (placed) plan = placed.plan;
  }
  return { ...s, plan, nextWeek: [] };
}

/** 좋아요를 저장하는 키: 재료 사전에 있으면 대표 이름, 없으면 정규화한 이름 */
export function likedKey(name: string): string {
  return findCatalogEntry(name)?.key ?? normalizeName(name);
}

export function isLiked(name: string, liked: string[]): boolean {
  return liked.includes(likedKey(name));
}

/** 이름만으로 재료 종류·보관 방식을 추측 (입력 폼 기본값) */
/** 오늘 이미 같은 이름으로 넣은 재료 (띄어쓰기·대소문자는 무시) */
export function sameDayDuplicates(inventory: Ingredient[], name: string, today: ISODate): Ingredient[] {
  const n = normalizeName(name);
  if (!n) return [];
  return inventory.filter((i) => i.addedAt === today && normalizeName(i.name) === n);
}

export function guessIngredient(
  name: string,
  customNames: CustomName[] = [],
): { category: Category; storage: StorageType } | null {
  const n = normalizeName(name);
  const custom = n ? customNames.find((c) => normalizeName(c.name) === n) : undefined;
  if (custom) return { category: custom.category, storage: custom.storage };
  if (name.includes(MEAL_KIT)) return { category: MEAL_KIT, storage: 'fridge' };
  const entry = findCatalogEntry(name);
  return entry ? { category: entry.category, storage: entry.storage } : null;
}

/**
 * 앱 상태 변경. UI 와 무관한 순수 함수라 웹·모바일에서 그대로 쓴다.
 * 재료를 빼면 오늘 이후 식단이 자동으로 바뀐다.
 */
export function reduce(state: AppState, action: Action, env: ReduceEnv): AppState {
  switch (action.type) {
    case 'ensurePlan':
      return planCoversDate(state.plan, env.today) ? state : newWeek(state, env);

    case 'againThisWeek': {
      if (!state.plan) return state;
      const placed = placeAgain(state.plan, ctxOf(state, env.recipes), action.recipeId, env.today);
      return placed ? { ...state, plan: placed.plan } : state;
    }

    case 'againNextWeek':
      return state.nextWeek.includes(action.recipeId)
        ? state
        : { ...state, nextWeek: [...state.nextWeek, action.recipeId] };

    case 'toggleLiked': {
      const key = likedKey(action.name);
      if (!key) return state;
      const liked = state.settings.liked.includes(key)
        ? state.settings.liked.filter((k) => k !== key)
        : [...state.settings.liked, key];
      return syncPlan({ ...state, settings: { ...state.settings, liked } }, env, 'rebuild');
    }

    case 'saveFavorite': {
      const memo = action.memo?.trim();
      const cur = state.favorites.find((f) => f.recipeId === action.recipeId);
      const fav: Favorite = cur
        ? { ...cur, count: cur.count + 1, lastAt: env.today, memo: memo ? memo : cur.memo }
        : { recipeId: action.recipeId, memo: memo ?? '', addedAt: env.today, lastAt: env.today, count: 1 };
      return { ...state, favorites: [fav, ...state.favorites.filter((f) => f.recipeId !== action.recipeId)] };
    }

    case 'updateFavoriteMemo':
      return {
        ...state,
        favorites: state.favorites.map((f) =>
          f.recipeId === action.recipeId ? { ...f, memo: action.memo.trim() } : f,
        ),
      };

    case 'removeFavorite':
      return { ...state, favorites: state.favorites.filter((f) => f.recipeId !== action.recipeId) };

    case 'removeCustomName': {
      const n = normalizeName(action.name);
      return { ...state, customNames: state.customNames.filter((c) => normalizeName(c.name) !== n) };
    }

    case 'removeNextWeek':
      return { ...state, nextWeek: state.nextWeek.filter((id) => id !== action.recipeId) };

    case 'addIngredient': {
      const name = action.name.trim();
      if (!name) return state;
      const item: Ingredient = {
        id: env.makeId(),
        name,
        category: action.category,
        storage: action.storage,
        addedAt: env.today,
      };
      const memo = action.memo?.trim();
      if (memo) item.memo = memo;
      if (isISODate(action.expiresAt)) item.expiresAt = action.expiresAt;
      const next = syncPlan({ ...state, inventory: [...state.inventory, item] }, env, 'rebuild');
      return { ...next, customNames: rememberName(state.customNames, item) };
    }

    case 'removeIngredient': {
      if (!state.inventory.some((i) => i.id === action.id)) return state;
      const inventory = state.inventory.filter((i) => i.id !== action.id);
      return syncPlan({ ...state, inventory }, env, 'repair');
    }

    case 'updateIngredient': {
      const cur = state.inventory.find((i) => i.id === action.id);
      if (!cur) return state;
      const p = action.patch;
      const item: Ingredient = { ...cur };
      if (p.name !== undefined && p.name.trim()) item.name = p.name.trim();
      if (p.category !== undefined && allCategories(state.settings).includes(p.category)) item.category = p.category;
      if (p.storage !== undefined) item.storage = p.storage;
      // 넣은 날짜는 오늘보다 뒤일 수 없다
      if (p.addedAt !== undefined && /^\d{4}-\d{2}-\d{2}$/.test(p.addedAt)) {
        item.addedAt = p.addedAt > env.today ? env.today : p.addedAt;
      }
      if (p.expiresAt !== undefined) {
        if (isISODate(p.expiresAt)) item.expiresAt = p.expiresAt;
        else if (p.expiresAt === '') delete item.expiresAt;
      }
      if (p.memo !== undefined) {
        const memo = p.memo.trim();
        if (memo) item.memo = memo;
        else delete item.memo;
      }
      const inventory = state.inventory.map((i) => (i.id === action.id ? item : i));
      const changed = { ...state, inventory };
      const onlyMemo =
        item.name === cur.name &&
        item.category === cur.category &&
        item.storage === cur.storage &&
        item.addedAt === cur.addedAt &&
        item.expiresAt === cur.expiresAt;
      // 메모만 고쳤으면 식단은 그대로
      if (onlyMemo) return changed;
      const next = syncPlan(changed, env, 'rebuild');
      const nameChanged = item.name !== cur.name || item.category !== cur.category || item.storage !== cur.storage;
      return nameChanged ? { ...next, customNames: rememberName(state.customNames, item) } : next;
    }

    case 'addCategory': {
      const name = cleanCategoryName(action.name);
      if (!name || name === '전체') return state;
      const exists = allCategories(state.settings).some((c) => normalizeName(c) === normalizeName(name));
      if (exists) return state;
      const t = state.settings.thresholds;
      // 새 종류의 알림 기준은 '기타' 기준으로 시작
      const thresholds = {
        fridge: { ...t.fridge, [name]: t.fridge['기타'] ?? DEFAULT_THRESHOLDS.fridge.기타 },
        freezer: { ...t.freezer, [name]: t.freezer['기타'] ?? DEFAULT_THRESHOLDS.freezer.기타 },
        room: { ...t.room, [name]: t.room['기타'] ?? DEFAULT_THRESHOLDS.room.기타 },
      };
      return {
        ...state,
        settings: {
          ...state.settings,
          customCategories: [...state.settings.customCategories, name],
          thresholds,
        },
      };
    }

    case 'removeCategory': {
      const name = action.name;
      if (!state.settings.customCategories.includes(name)) return state;
      const drop = (r: Record<string, number>) => {
        const { [name]: _gone, ...rest } = r;
        return rest;
      };
      const t = state.settings.thresholds;
      const used = state.inventory.some((i) => i.category === name);
      const next: AppState = {
        ...state,
        settings: {
          ...state.settings,
          customCategories: state.settings.customCategories.filter((c) => c !== name),
          thresholds: { fridge: drop(t.fridge), freezer: drop(t.freezer), room: drop(t.room) },
        },
        inventory: state.inventory.map((i) => (i.category === name ? { ...i, category: '기타' } : i)),
        customNames: state.customNames.map((c) => (c.category === name ? { ...c, category: '기타' } : c)),
      };
      // 기준 일수가 바뀌어 우선 소진이 달라질 수 있다
      return used ? syncPlan(next, env, 'rebuild') : next;
    }

    case 'setPriority': {
      const inventory = state.inventory.map((i) => {
        if (i.id !== action.id) return i;
        const { priority: _old, ...rest } = i;
        return action.priority === null ? rest : { ...rest, priority: action.priority };
      });
      return syncPlan({ ...state, inventory }, env, 'rebuild');
    }

    case 'regeneratePlan':
      return syncPlan(state, env, 'rebuild');

    case 'swapMeal':
      return state.plan
        ? { ...state, plan: swapMeal(state.plan, ctxOf(state, env.recipes), action.date, action.slot) }
        : state;

    case 'chooseMeal':
      return state.plan
        ? {
            ...state,
            plan: chooseMeal(state.plan, ctxOf(state, env.recipes), action.date, action.slot, action.recipeId),
          }
        : state;

    case 'clearMeal':
      return state.plan
        ? {
            ...state,
            plan: {
              ...state.plan,
              days: state.plan.days.map((d) =>
                d.date !== action.date ? d : { ...d, meals: d.meals.filter((m) => m.slot !== action.slot) },
              ),
            },
          }
        : state;

    case 'updateSettings': {
      const next = { ...state, settings: { ...state.settings, ...action.patch } };
      // 끼니·장보기 설정이 바뀔 때만 식단을 새로 짠다 (알림 기준만 바꾸면 그대로)
      const affectsPlan = 'slots' in action.patch || 'kids' in action.patch;
      return affectsPlan ? syncPlan(next, env, 'rebuild') : next;
    }

    case 'resetThresholds': {
      // 직접 추가한 종류는 '기타' 기준으로 되돌린다
      const thresholds: FreshnessThresholds = cloneThresholds();
      for (const s of ['fridge', 'freezer', 'room'] as const) {
        for (const c of state.settings.customCategories) thresholds[s][c] = thresholds[s]['기타'] ?? DEFAULT_THRESHOLDS[s].기타;
      }
      return { ...state, settings: { ...state.settings, thresholds } };
    }

    case 'addShopping':
      return {
        ...state,
        shopping: mergeShopping(state.shopping, action.name, action.forRecipes, env.makeId),
      };

    case 'toggleShopping':
      return {
        ...state,
        shopping: state.shopping.map((i) => (i.id === action.id ? { ...i, done: !i.done } : i)),
      };

    case 'removeShopping':
      return { ...state, shopping: state.shopping.filter((i) => i.id !== action.id) };

    case 'clearDoneShopping':
      return { ...state, shopping: state.shopping.filter((i) => !i.done) };

    case 'haveIngredient': {
      const guess = guessIngredient(action.name, state.customNames);
      const next = reduce(
        state,
        {
          type: 'addIngredient',
          name: action.name,
          category: guess?.category ?? '기타',
          storage: action.storage ?? guess?.storage ?? 'fridge',
        },
        env,
      );
      const n = normalizeName(action.name);
      return { ...next, shopping: next.shopping.filter((i) => i.done || normalizeName(i.name) !== n) };
    }

    case 'shoppingToFridge': {
      const item = state.shopping.find((i) => i.id === action.id);
      if (!item) return state;
      const guess = guessIngredient(item.name, state.customNames);
      const next = reduce(
        state,
        {
          type: 'addIngredient',
          name: item.name,
          category: guess?.category ?? '기타',
          storage: action.storage ?? guess?.storage ?? 'fridge',
        },
        env,
      );
      return { ...next, shopping: next.shopping.filter((i) => i.id !== action.id) };
    }

    case 'saveMyRecipe': {
      const recipe: Recipe = { ...action.recipe, mine: true };
      const exists = state.myRecipes.some((r) => r.id === recipe.id);
      const myRecipes = exists
        ? state.myRecipes.map((r) => (r.id === recipe.id ? recipe : r))
        : [recipe, ...state.myRecipes];
      const next = { ...state, myRecipes };
      // 고친 레시피로 더는 못 만드는 끼니만 바꾼다
      return exists && next.plan ? syncPlan(next, env, 'repair') : next;
    }

    case 'removeMyRecipe': {
      if (!state.myRecipes.some((r) => r.id === action.id)) return state;
      const next: AppState = {
        ...state,
        myRecipes: state.myRecipes.filter((r) => r.id !== action.id),
        favorites: state.favorites.filter((f) => f.recipeId !== action.id),
        nextWeek: state.nextWeek.filter((id) => id !== action.id),
      };
      return next.plan ? syncPlan(next, env, 'repair') : next;
    }

    case 'doneShoppingToFridge':
      return state.shopping
        .filter((i) => i.done)
        .reduce((s, i) => reduce(s, { type: 'shoppingToFridge', id: i.id }, env), state);
  }
}

/** 저장된 데이터를 현재 형식으로 맞춘다 (빠진 설정은 기본값으로) */
export function hydrate(raw: unknown): AppState {
  const base = initialState();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<AppState>;
  const settings = { ...base.settings, ...(r.settings ?? {}) };
  if (!Array.isArray(settings.liked)) settings.liked = [];
  settings.customCategories = Array.isArray(settings.customCategories)
    ? [...new Set(settings.customCategories.filter((c): c is string => typeof c === 'string' && !!c.trim()))].filter(
        (c) => !(CATEGORIES as readonly string[]).includes(c),
      )
    : [];
  settings.thresholds = {
    fridge: { ...base.settings.thresholds.fridge, ...(r.settings?.thresholds?.fridge ?? {}) },
    freezer: { ...base.settings.thresholds.freezer, ...(r.settings?.thresholds?.freezer ?? {}) },
    room: { ...base.settings.thresholds.room, ...(r.settings?.thresholds?.room ?? {}) },
  };
  return {
    version: 1,
    inventory: Array.isArray(r.inventory) ? r.inventory.filter(isItem).map((i) => fixItem(i, settings)) : [],
    plan: r.plan ?? null,
    settings,
    shopping: Array.isArray(r.shopping) ? r.shopping : [],
    nextWeek: Array.isArray(r.nextWeek) ? r.nextWeek : [],
    customNames: Array.isArray(r.customNames) ? r.customNames : [],
    favorites: Array.isArray(r.favorites) ? r.favorites : [],
    myRecipes: Array.isArray(r.myRecipes) ? r.myRecipes : [],
  };
}

function isItem(x: unknown): x is Ingredient {
  return !!x && typeof x === 'object' && typeof (x as Ingredient).id === 'string' && typeof (x as Ingredient).name === 'string';
}

/** 예전에 저장한 재료를 현재 형식으로: 메모는 문자열만, 모르는 종류는 '기타' */
function fixItem(i: Ingredient, settings: Settings): Ingredient {
  const item: Ingredient = { ...i };
  if (typeof item.category !== 'string' || !allCategories(settings).includes(item.category)) item.category = '기타';
  if (!['fridge', 'freezer', 'room'].includes(item.storage)) item.storage = 'fridge';
  if (typeof item.memo !== 'string' || !item.memo.trim()) delete item.memo;
  if (!isISODate(item.expiresAt)) delete item.expiresAt;
  return item;
}
