import { describe, expect, it } from 'vitest';
import {
  addDays,
  findCatalogEntry,
  freshnessOf,
  generatePlan,
  initialState,
  reduce,
  RECIPES,
  seasonalRecommendations,
  shoppingFromPlan,
  DEFAULT_THRESHOLDS,
  type AppState,
  type Action,
  type Category,
  type StorageType,
} from '../src';

let n = 0;
const env = (today: string) => ({ today, recipes: RECIPES, makeId: () => `id${++n}` });
const TODAY = '2026-12-14';

function withFridge(items: Array<[string, Category, StorageType?]>, today = TODAY): AppState {
  let s = initialState();
  for (const [name, category, storage] of items)
    s = reduce(s, { type: 'addIngredient', name, category, storage: storage ?? 'fridge' }, env(today));
  return s;
}

const recipeIdsUsing = (s: AppState, fromDate: string) =>
  s.plan!.days.filter((d) => d.date >= fromDate).flatMap((d) => d.meals.map((m) => m.recipeId));

describe('재료 매칭', () => {
  it('세부 이름도 대표 재료로 인식한다', () => {
    expect(findCatalogEntry('돼지고기 목살')?.key).toBe('돼지고기');
    expect(findCatalogEntry('삼겹살')?.key).toBe('돼지고기');
    expect(findCatalogEntry('계란')?.key).toBe('달걀');
    expect(findCatalogEntry('배추김치')?.key).toBe('김치');
    expect(findCatalogEntry('양배추')?.key).toBe('양배추');
  });
  it('짧은 이름이 다른 재료에 섞여 잘못 잡히지 않는다', () => {
    expect(findCatalogEntry('양파')?.key).toBe('양파');
    expect(findCatalogEntry('단호박')?.key).toBe('단호박');
  });
});

describe('보관 기간 알림', () => {
  const item = (addedAt: string, storage: StorageType, category: Category) => ({
    id: 'x', name: 'x', addedAt, storage, category,
  });
  it('냉장 육류는 3일이면 오래됨', () => {
    expect(freshnessOf(item('2026-12-11', 'fridge', '육류'), TODAY, DEFAULT_THRESHOLDS).status).toBe('old');
    expect(freshnessOf(item('2026-12-12', 'fridge', '육류'), TODAY, DEFAULT_THRESHOLDS).status).toBe('soon');
    expect(freshnessOf(item('2026-12-14', 'fridge', '육류'), TODAY, DEFAULT_THRESHOLDS).status).toBe('ok');
  });
  it('냉동은 훨씬 길게 본다', () => {
    expect(freshnessOf(item('2026-11-01', 'freezer', '육류'), TODAY, DEFAULT_THRESHOLDS).status).toBe('ok');
    expect(freshnessOf(item('2026-09-01', 'freezer', '육류'), TODAY, DEFAULT_THRESHOLDS).status).toBe('old');
  });
  it('기준 일수를 바꿀 수 있다', () => {
    const t: typeof DEFAULT_THRESHOLDS = JSON.parse(JSON.stringify(DEFAULT_THRESHOLDS));
    t.fridge.육류 = 10;
    expect(freshnessOf(item('2026-12-11', 'fridge', '육류'), TODAY, t).status).toBe('ok');
  });
});

describe('주간 식단', () => {
  const fridge: Array<[string, Category, StorageType?]> = [
    ['김치', '김치·반찬'],
    ['돼지고기', '육류'],
    ['달걀', '달걀·유제품'],
    ['대파', '채소'],
    ['양파', '채소'],
    ['두부', '두부·콩'],
    ['애호박', '채소'],
    ['감자', '채소'],
    ['콩나물', '채소'],
    ['무', '채소'],
    ['어묵', '가공식품'],
    ['고등어', '해산물', 'freezer'],
  ];

  it('오늘부터 7일, 끼니마다 메뉴를 채운다', () => {
    const s = withFridge(fridge);
    expect(s.plan!.startDate).toBe(TODAY);
    expect(s.plan!.days).toHaveLength(7);
    for (const d of s.plan!.days) expect(d.meals.map((m) => m.slot)).toEqual(['아침', '점심', '저녁']);
  });

  it('같은 메뉴를 이틀 연속 넣지 않는다', () => {
    const s = withFridge(fridge);
    const days = s.plan!.days;
    for (let i = 1; i < days.length; i++) {
      const prev = days[i - 1]!.meals.map((m) => m.recipeId);
      for (const m of days[i]!.meals) expect(prev).not.toContain(m.recipeId);
    }
  });

  it('재료가 충분하면 냉장고 재료만으로 대부분 채운다', () => {
    const s = withFridge(fridge);
    const meals = s.plan!.days.flatMap((d) => d.meals);
    const fromFridge = meals.filter((m) => m.missing.length === 0).length;
    expect(fromFridge / meals.length).toBeGreaterThan(0.8);
  });

  it('재료가 한두 가지뿐이어도 식단이 비지 않고 살 재료를 알려 준다', () => {
    for (const items of [[['양파', '채소']], [['김치', '김치·반찬']], [['돼지고기', '육류'], ['양파', '채소']]] as Array<Array<[string, Category]>>) {
      const s = withFridge(items);
      for (const d of s.plan!.days) expect(d.meals.length, `${items}:${d.date}`).toBe(3);
      expect(shoppingFromPlan(s.plan, RECIPES, TODAY).length).toBeGreaterThan(0);
    }
  });

  it('재료를 빼면 오늘 이후 그 재료가 필요한 메뉴가 자동으로 바뀐다', () => {
    let s = withFridge(fridge);
    const kimchiDishes = RECIPES.filter((r) => r.ingredients.includes('김치')).map((r) => r.id);
    expect(recipeIdsUsing(s, TODAY).some((id) => kimchiDishes.includes(id))).toBe(true);

    // 이틀 뒤에 김치를 다 먹어서 뺌
    const later = addDays(TODAY, 2);
    const before = s.plan!;
    const kimchi = s.inventory.find((i) => i.name === '김치')!;
    s = reduce(s, { type: 'removeIngredient', id: kimchi.id }, env(later));

    // 지난 날짜는 그대로
    expect(s.plan!.days.slice(0, 2)).toEqual(before.days.slice(0, 2));
    // 이후 날짜에는 김치 메뉴가 없고, 바뀐 메뉴에는 표시가 남는다
    for (const id of recipeIdsUsing(s, later)) expect(kimchiDishes).not.toContain(id);
    const replaced = s.plan!.days.flatMap((d) => d.meals).filter((m) => m.replacedFrom);
    expect(replaced.length).toBeGreaterThan(0);
    for (const m of replaced) expect(kimchiDishes).toContain(m.replacedFrom);
    // 김치와 상관없는 메뉴는 유지된다
    for (const d of s.plan!.days.filter((d) => d.date >= later)) {
      const old = before.days.find((x) => x.date === d.date)!;
      for (const m of d.meals) if (!m.replacedFrom) {
        expect(old.meals.find((o) => o.slot === m.slot)!.recipeId).toBe(m.recipeId);
      }
    }
  });

  it('제철 메뉴는 재료가 조금 모자라도 넣고, 살 재료를 알려준다', () => {
    const s = withFridge([['무', '채소'], ['달걀', '달걀·유제품'], ['대파', '채소']]);
    const list = shoppingFromPlan(s.plan, RECIPES, TODAY);
    expect(list.length).toBeGreaterThan(0);
    // 12월 제철: 굴국밥(굴), 동태찌개(동태) 등
    expect(list.map((x) => x.name)).toEqual(expect.arrayContaining(['굴']));
  });

  it('장보기 허용을 끄면 냉장고 재료로만 짠다', () => {
    let s = withFridge(fridge);
    s = reduce(s, { type: 'updateSettings', patch: { allowShopping: false } }, env(TODAY));
    expect(shoppingFromPlan(s.plan, RECIPES, TODAY)).toEqual([]);
  });

  it('끼니 설정을 바꾸면 반영된다', () => {
    let s = withFridge(fridge);
    s = reduce(s, { type: 'updateSettings', patch: { slots: ['저녁'] } }, env(TODAY));
    for (const d of s.plan!.days) expect(d.meals.map((m) => m.slot)).toEqual(['저녁']);
  });

  it('메뉴 바꾸기는 다른 메뉴를 고른다', () => {
    let s = withFridge(fridge);
    const before = s.plan!.days[0]!.meals[2]!.recipeId;
    s = reduce(s, { type: 'swapMeal', date: TODAY, slot: '저녁' }, env(TODAY));
    expect(s.plan!.days[0]!.meals[2]!.recipeId).not.toBe(before);
  });

  it('냉장고가 비면 계획도 비어 있다', () => {
    const s = reduce(initialState(), { type: 'ensurePlan' }, env(TODAY));
    expect(s.plan!.days.every((d) => d.meals.length === 0)).toBe(true);
  });

  it('계획 기간이 지나면 오늘부터 새로 만든다', () => {
    const s = withFridge(fridge);
    const next = reduce(s, { type: 'ensurePlan' } as Action, env(addDays(TODAY, 8)));
    expect(next.plan!.startDate).toBe(addDays(TODAY, 8));
  });

  it('같은 입력이면 같은 계획', () => {
    const ctx = { inventory: withFridge(fridge).inventory, recipes: RECIPES, settings: initialState().settings };
    expect(generatePlan(ctx, TODAY)).toEqual(generatePlan(ctx, TODAY));
  });
});

describe('제철 추천과 장보기', () => {
  it('이번 달 제철 메뉴를 부족한 재료가 적은 순으로 보여준다', () => {
    const s = withFridge([['무', '채소'], ['굴', '해산물']]);
    const recs = seasonalRecommendations(s.inventory, RECIPES, 12);
    expect(recs[0]!.missing).toEqual([]);
    expect(recs.every((r) => r.recipe.months!.includes(12))).toBe(true);
  });

  it('장본 재료를 냉장고로 옮기면 종류·보관이 자동으로 정해진다', () => {
    let s = initialState();
    s = reduce(s, { type: 'addShopping', name: '동태', forRecipes: ['동태찌개'] }, env(TODAY));
    s = reduce(s, { type: 'addShopping', name: '동태', forRecipes: ['동태찌개', '다른메뉴'] }, env(TODAY));
    expect(s.shopping).toHaveLength(1);
    s = reduce(s, { type: 'shoppingToFridge', id: s.shopping[0]!.id }, env(TODAY));
    expect(s.shopping).toHaveLength(0);
    expect(s.inventory[0]).toMatchObject({ name: '동태', category: '해산물', storage: 'freezer', addedAt: TODAY });
  });
});

describe('레시피 데이터', () => {
  it('모든 레시피에 조리 순서와 검색 링크가 있다', async () => {
    const { recipeDetail, CATALOG } = await import('../src');
    const keys = new Set(CATALOG.map((c) => c.key));
    for (const r of RECIPES) {
      const d = recipeDetail(r);
      expect(d.steps.length, r.id).toBeGreaterThanOrEqual(2);
      expect(d.youtubeUrl).toContain('youtube.com/results');
      for (const k of [...r.ingredients, ...(r.optional ?? [])]) expect(keys.has(k), `${r.id}:${k}`).toBe(true);
    }
  });
});

describe('사야 할 재료 분류', () => {
  it('이미 있음으로 고르면 냉장고에 들어가고 식단의 사야 함에서 빠진다', () => {
    let s = withFridge([['김치', '김치·반찬']]);
    const before = shoppingFromPlan(s.plan, RECIPES, TODAY).map((x) => x.name);
    expect(before).toContain('돼지고기');
    s = reduce(s, { type: 'addShopping', name: '돼지고기', forRecipes: ['김치찌개'] }, env(TODAY));
    s = reduce(s, { type: 'haveIngredient', name: '돼지고기' }, env(TODAY));
    expect(s.inventory.find((i) => i.name === '돼지고기')).toMatchObject({ category: '육류', storage: 'fridge', addedAt: TODAY });
    expect(s.shopping).toHaveLength(0);
    expect(shoppingFromPlan(s.plan, RECIPES, TODAY).map((x) => x.name)).not.toContain('돼지고기');
  });
});

describe('실온 보관', () => {
  it('실온 재료도 넣을 수 있고 기준 일수로 알림을 준다', () => {
    const s = withFridge([['감자', '채소', 'room']]);
    expect(s.inventory[0]!.storage).toBe('room');
    const item = { ...s.inventory[0]!, addedAt: '2026-11-25' };
    expect(freshnessOf(item, TODAY, s.settings.thresholds).status).toBe('old');
  });
  it('감자·양파·라면은 실온이 기본', async () => {
    const { guessIngredient } = await import('../src');
    expect(guessIngredient('감자')?.storage).toBe('room');
    expect(guessIngredient('양파')?.storage).toBe('room');
    expect(guessIngredient('라면')?.storage).toBe('room');
  });
  it('예전에 저장된 설정에도 실온 기준이 채워진다', async () => {
    const { hydrate } = await import('../src');
    const s = hydrate({ settings: { thresholds: { fridge: DEFAULT_THRESHOLDS.fridge, freezer: DEFAULT_THRESHOLDS.freezer } } });
    expect(s.settings.thresholds.room.채소).toBe(14);
  });
});
