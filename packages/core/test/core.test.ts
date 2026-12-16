import { describe, expect, it } from 'vitest';
import {
  addDays,
  findCatalogEntry,
  freshnessOf,
  generatePlan,
  recommendForDay,
  recommendForWeek,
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

  it('식단은 있는 재료로만 짠다', () => {
    const s = withFridge(fridge);
    for (const d of s.plan!.days) for (const m of d.meals) expect(m.missing).toEqual([]);
    expect(shoppingFromPlan(s.plan, RECIPES, TODAY)).toEqual([]);
  });

  it('재료가 적어도 있는 재료로 만들 수 있는 메뉴로 채운다', () => {
    const s = withFridge([['김치', '김치·반찬']]);
    for (const d of s.plan!.days) {
      expect(d.meals.length).toBeGreaterThan(0);
      for (const m of d.meals) expect(m.missing).toEqual([]);
    }
  });

  it('추천 식단은 1~2가지만 사면 되는 메뉴를 제철 우선으로 보여 주고, 고르면 식단에 들어간다', () => {
    let s = withFridge([['무', '채소'], ['달걀', '달걀·유제품'], ['대파', '채소']]);
    const ctx = { inventory: s.inventory, recipes: RECIPES, settings: s.settings };
    const recs = recommendForDay(s.plan!, ctx, TODAY);
    expect(recs.length).toBeGreaterThan(0);
    for (const r of recs) expect(r.missing.length).toBeGreaterThanOrEqual(1);
    expect(recs[0]!.seasonal).toBe(true);
    const week = [...recommendForWeek(s.plan!, ctx, TODAY, 2).values()].flat().map((r) => r.recipeId);
    expect(new Set(week).size).toBeGreaterThan(6);
    s = reduce(s, { type: 'chooseMeal', date: TODAY, slot: '저녁', recipeId: recs[0]!.recipeId }, env(TODAY));
    const dinner = s.plan!.days[0]!.meals.find((m) => m.slot === '저녁')!;
    expect(dinner).toMatchObject({ recipeId: recs[0]!.recipeId, chosen: true });
    expect(shoppingFromPlan(s.plan, RECIPES, TODAY).map((x) => x.name)).toEqual(expect.arrayContaining(recs[0]!.missing));
    // 재료를 더 넣어 식단을 새로 짜도 고른 추천 식단은 유지
    s = reduce(s, { type: 'addIngredient', name: '감자', category: '채소', storage: 'room' }, env(TODAY));
    expect(s.plan!.days[0]!.meals.find((m) => m.slot === '저녁')!.recipeId).toBe(recs[0]!.recipeId);
  });

  it('어린이 설정을 켜면 매운 메뉴가 빠진다', () => {
    let s = withFridge(fridge);
    s = reduce(s, { type: 'updateSettings', patch: { kids: true } }, env(TODAY));
    for (const d of s.plan!.days)
      for (const m of d.meals) expect(RECIPES.find((r) => r.id === m.recipeId)!.spicy, m.recipeId).toBeFalsy();
    const ctx = { inventory: s.inventory, recipes: RECIPES, settings: s.settings };
    for (const r of recommendForDay(s.plan!, ctx, TODAY, 10))
      expect(RECIPES.find((x) => x.id === r.recipeId)!.spicy).toBeFalsy();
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

  it('체크한 장바구니 항목만 한꺼번에 냉장고로 옮긴다', () => {
    let s = initialState();
    for (const name of ['동태', '대파', '두부']) s = reduce(s, { type: 'addShopping', name, forRecipes: [] }, env(TODAY));
    const byName = (n: string) => s.shopping.find((i) => i.name === n)!.id;
    s = reduce(s, { type: 'toggleShopping', id: byName('동태') }, env(TODAY));
    s = reduce(s, { type: 'toggleShopping', id: byName('두부') }, env(TODAY));
    s = reduce(s, { type: 'doneShoppingToFridge' }, env(TODAY));
    expect(s.shopping.map((i) => i.name)).toEqual(['대파']);
    expect(s.inventory.map((i) => i.name).sort()).toEqual(['동태', '두부']);
    expect(s.inventory.find((i) => i.name === '동태')).toMatchObject({ storage: 'freezer' });
  });
});

describe('레시피 데이터', () => {
  it('레시피가 100가지 이상', () => expect(RECIPES.length).toBeGreaterThanOrEqual(100));
  it('모든 레시피에 조리 순서와 검색 링크가 있다', async () => {
    const { recipeDetail, CATALOG } = await import('../src');
    const keys = new Set(CATALOG.map((c) => c.key));
    for (const r of RECIPES) {
      const d = recipeDetail(r);
      expect(d.steps.length, r.id).toBeGreaterThanOrEqual(2);
      expect(d.youtubeUrl).toContain('youtube.com/results');
      expect(RECIPES.filter((x) => x.id === r.id), r.id).toHaveLength(1);
      for (const k of [...r.ingredients, ...(r.optional ?? [])]) expect(keys.has(k), `${r.id}:${k}`).toBe(true);
    }
  });
});

describe('사야 할 재료 분류', () => {
  it('이미 있음으로 고르면 냉장고에 들어가고 사야 함에서 빠진다', () => {
    let s = withFridge([['김치', '김치·반찬']]);
    s = reduce(s, { type: 'chooseMeal', date: TODAY, slot: '저녁', recipeId: 'kimchi-jjigae' }, env(TODAY));
    expect(shoppingFromPlan(s.plan, RECIPES, TODAY).map((x) => x.name)).toContain('돼지고기');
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

describe('우선 소진', () => {
  it('냉장 고기·해산물은 자동으로 우선 소진, 냉동은 아님', async () => {
    const { isPriority } = await import('../src');
    const s = withFridge([['돼지고기', '육류'], ['오징어', '해산물'], ['두부', '두부·콩'], ['양파', '채소'], ['고등어', '해산물', 'freezer']]);
    const p = Object.fromEntries(s.inventory.map((i) => [i.name, isPriority(i, s.settings.thresholds)]));
    expect(p).toEqual({ 돼지고기: true, 오징어: true, 두부: false, 양파: false, 고등어: false });
  });

  it('직접 우선 소진으로 지정하면 그 재료를 첫날부터 쓴다', () => {
    let s = withFridge([['달걀', '달걀·유제품'], ['대파', '채소'], ['양파', '채소'], ['감자', '채소'], ['콩나물', '채소'], ['가지', '채소'], ['시금치', '채소']]);
    const gaji = s.inventory.find((i) => i.name === '가지')!;
    s = reduce(s, { type: 'setPriority', id: gaji.id, priority: true }, env(TODAY));
    expect(s.inventory.find((i) => i.id === gaji.id)!.priority).toBe(true);
    const uses = (d: number) => s.plan!.days[d]!.meals.some((m) => RECIPES.find((r) => r.id === m.recipeId)!.ingredients.includes('시금치'));
    // 시금치 우선 지정 → 첫날 사용
    const spinach = s.inventory.find((i) => i.name === '시금치')!;
    s = reduce(s, { type: 'setPriority', id: spinach.id, priority: true }, env(TODAY));
    expect(uses(0)).toBe(true);
    // 자동으로 되돌리기
    s = reduce(s, { type: 'setPriority', id: spinach.id, priority: null }, env(TODAY));
    expect('priority' in s.inventory.find((i) => i.id === spinach.id)!).toBe(false);
  });

  it('금방 상하는 고기는 첫날에 쓴다', () => {
    const s = withFridge([['달걀', '달걀·유제품'], ['대파', '채소'], ['양파', '채소'], ['감자', '채소'], ['두부', '두부·콩', 'freezer'], ['소고기', '육류']]);
    const day0 = s.plan!.days[0]!.meals.map((m) => RECIPES.find((r) => r.id === m.recipeId)!);
    expect(day0.some((r) => r.ingredients.includes('소고기'))).toBe(true);
  });
});

describe('또 먹기', () => {
  const fridge: Array<[string, Category, StorageType?]> = [
    ['김치', '김치·반찬'], ['돼지고기', '육류'], ['달걀', '달걀·유제품'], ['대파', '채소'], ['양파', '채소'], ['두부', '두부·콩'], ['감자', '채소'],
  ];
  it('이번 주에 또: 오늘 이후 날짜에 한 번 더 넣고, 전날·다음 날은 피한다', () => {
    let s = withFridge(fridge);
    const meal = s.plan!.days[0]!.meals[1]!;
    s = reduce(s, { type: 'againThisWeek', recipeId: meal.recipeId }, env(TODAY));
    const placed = s.plan!.days.flatMap((d) => d.meals.map((m) => ({ d: d.date, m }))).filter((x) => x.m.again);
    expect(placed).toHaveLength(1);
    expect(placed[0]!.m).toMatchObject({ recipeId: meal.recipeId, chosen: true });
    expect(placed[0]!.d > TODAY).toBe(true);
    const idx = s.plan!.days.findIndex((d) => d.date === placed[0]!.d);
    for (const j of [idx - 1, idx + 1]) {
      const d = s.plan!.days[j];
      if (d) expect(d.meals.map((m) => m.recipeId)).not.toContain(meal.recipeId);
    }
  });

  it('다음 주에도: 새 주 식단을 짤 때 들어가고 목록은 비워진다', () => {
    let s = withFridge(fridge);
    s = reduce(s, { type: 'againNextWeek', recipeId: 'japchae' }, env(TODAY));
    s = reduce(s, { type: 'againNextWeek', recipeId: 'japchae' }, env(TODAY));
    expect(s.nextWeek).toEqual(['japchae']);
    // 이번 주에는 영향 없음
    expect(s.plan!.days.flatMap((d) => d.meals).some((m) => m.recipeId === 'japchae' && m.again)).toBe(false);
    const nextWeekStart = addDays(TODAY, 7);
    s = reduce(s, { type: 'ensurePlan' }, env(nextWeekStart));
    expect(s.plan!.startDate).toBe(nextWeekStart);
    const m = s.plan!.days.flatMap((d) => d.meals).find((x) => x.recipeId === 'japchae')!;
    expect(m).toMatchObject({ again: true, chosen: true });
    expect(m.missing.length).toBeGreaterThan(0); // 당면·시금치·당근은 사야 함
    expect(s.nextWeek).toEqual([]);
  });
});

describe('내가 넣은 재료 이름 기억', () => {
  it('사전에 없는 이름은 자동완성용으로 기억하고 종류·보관도 다음에 채워 준다', async () => {
    const { guessIngredient } = await import('../src');
    let s = withFridge([['돼지고기', '육류'], ['그릭요거트', '달걀·유제품'], ['훈제오리', '육류', 'freezer']]);
    expect(s.customNames.map((c) => c.name)).toEqual(['훈제오리', '그릭요거트']);
    expect(guessIngredient('훈제 오리', s.customNames)).toEqual({ category: '육류', storage: 'freezer' });
    // 같은 이름을 다시 넣어도 중복되지 않음
    s = reduce(s, { type: 'addIngredient', name: '그릭요거트', category: '달걀·유제품', storage: 'fridge' }, env(TODAY));
    expect(s.customNames).toHaveLength(2);
    s = reduce(s, { type: 'removeCustomName', name: '그릭요거트' }, env(TODAY));
    expect(s.customNames.map((c) => c.name)).toEqual(['훈제오리']);
  });
});

describe('좋아하는 재료', () => {
  const fridge: Array<[string, Category, StorageType?]> = [
    ['김치', '김치·반찬'], ['돼지고기', '육류', 'freezer'], ['달걀', '달걀·유제품'], ['대파', '채소'], ['양파', '채소'],
    ['두부', '두부·콩', 'freezer'], ['감자', '채소', 'room'], ['애호박', '채소'], ['콩나물', '채소'], ['무', '채소'], ['어묵', '가공식품'],
  ];
  const countUsing = (s: AppState, key: string) =>
    s.plan!.days.flatMap((d) => d.meals).filter((m) => RECIPES.find((r) => r.id === m.recipeId)!.ingredients.includes(key)).length;

  it('좋아요를 누른 재료가 들어간 메뉴가 더 많아진다', () => {
    let s = withFridge(fridge);
    const before = countUsing(s, '애호박');
    s = reduce(s, { type: 'toggleLiked', name: '애호박' }, env(TODAY));
    expect(s.settings.liked).toEqual(['애호박']);
    expect(countUsing(s, '애호박')).toBeGreaterThan(before);
  });

  it('세부 이름도 같은 재료로 보고, 빼고 다시 넣어도 유지된다', async () => {
    const { isLiked } = await import('../src');
    let s = withFridge([['돼지고기 목살', '육류']]);
    s = reduce(s, { type: 'toggleLiked', name: '돼지고기 목살' }, env(TODAY));
    expect(s.settings.liked).toEqual(['돼지고기']);
    s = reduce(s, { type: 'removeIngredient', id: s.inventory[0]!.id }, env(TODAY));
    s = reduce(s, { type: 'addIngredient', name: '삼겹살', category: '육류', storage: 'fridge' }, env(TODAY));
    expect(isLiked('삼겹살', s.settings.liked)).toBe(true);
    s = reduce(s, { type: 'toggleLiked', name: '삼겹살' }, env(TODAY));
    expect(s.settings.liked).toEqual([]);
  });
});

describe('또 먹기 목록', () => {
  it('메모와 함께 저장되고, 다시 고르면 횟수가 늘며 메모 수정·삭제가 된다', () => {
    let s = withFridge([['돼지고기', '육류'], ['양파', '채소']]);
    s = reduce(s, { type: 'saveFavorite', recipeId: 'jeyuk', memo: '  고추장 조금 덜  ' }, env(TODAY));
    expect(s.favorites).toEqual([{ recipeId: 'jeyuk', memo: '고추장 조금 덜', addedAt: TODAY, lastAt: TODAY, count: 1 }]);
    s = reduce(s, { type: 'saveFavorite', recipeId: 'jeyuk' }, env(addDays(TODAY, 3)));
    expect(s.favorites[0]).toMatchObject({ memo: '고추장 조금 덜', count: 2, lastAt: addDays(TODAY, 3), addedAt: TODAY });
    s = reduce(s, { type: 'updateFavoriteMemo', recipeId: 'jeyuk', memo: '양배추 듬뿍' }, env(TODAY));
    expect(s.favorites[0]!.memo).toBe('양배추 듬뿍');
    s = reduce(s, { type: 'removeFavorite', recipeId: 'jeyuk' }, env(TODAY));
    expect(s.favorites).toEqual([]);
  });
});

describe('장바구니 공유', () => {
  it('고른 항목만 공유용 글로 만든다', async () => {
    const { shoppingShareText } = await import('../src');
    const text = shoppingShareText(
      [
        { id: 'a', name: '돼지고기', forRecipes: ['김치찌개', '제육볶음'], done: false },
        { id: 'b', name: '대파', forRecipes: [], done: false },
      ],
      TODAY,
    );
    expect(text).toBe('[장보기 목록] 12월 14일 · 2가지\n☐ 돼지고기 (김치찌개, 제육볶음)\n☐ 대파');
  });
});

describe('밀키트', () => {
  const kitMeals = (s: AppState) =>
    s.plan!.days.flatMap((d) => d.meals.map((m) => ({ date: d.date, ...m }))).filter((m) => m.recipeId.startsWith('kit:'));

  it('밀키트 하나는 식단의 한 끼로 딱 한 번 들어간다', () => {
    const s = withFridge([
      ['부대찌개', '밀키트'],
      ['돼지고기', '육류'],
      ['김치', '김치·반찬'],
      ['두부', '두부·콩'],
      ['달걀', '달걀·유제품'],
      ['대파', '채소'],
      ['양파', '채소'],
    ]);
    const kits = kitMeals(s);
    expect(kits).toHaveLength(1);
    expect(kits[0]!.recipeId).toBe('kit:부대찌개 밀키트');
    expect(kits[0]!.missing).toEqual([]);
    expect(kits[0]!.date).toBe(TODAY);
  });

  it('같은 밀키트를 두 개 넣으면 두 끼, 빼면 그 끼니가 바뀐다', () => {
    let s = withFridge([
      ['밀푀유나베 밀키트', '밀키트'],
      ['밀푀유나베 밀키트', '밀키트', 'freezer'],
      ['달걀', '달걀·유제품'],
      ['대파', '채소'],
    ]);
    expect(kitMeals(s)).toHaveLength(2);
    const id = s.inventory.find((i) => i.category === '밀키트')!.id;
    s = reduce(s, { type: 'removeIngredient', id }, env(TODAY));
    expect(kitMeals(s)).toHaveLength(1);
    s = reduce(s, { type: 'removeIngredient', id: s.inventory.find((i) => i.category === '밀키트')!.id }, env(TODAY));
    expect(kitMeals(s)).toHaveLength(0);
  });

  it('이름에 밀키트가 있으면 종류를 자동으로 밀키트로 정하고, 냉장 밀키트는 우선 소진된다', async () => {
    const { guessIngredient, isPriority, recipeById } = await import('../src');
    expect(guessIngredient('감바스 밀키트')).toEqual({ category: '밀키트', storage: 'fridge' });
    const s = withFridge([['감바스', '밀키트']]);
    expect(isPriority(s.inventory[0]!, s.settings.thresholds)).toBe(true);
    // 냉장고에서 빠진 뒤에도 이름을 보여 줄 수 있다
    expect(recipeById(RECIPES, 'kit:감바스 밀키트')?.name).toBe('감바스 밀키트');
  });
});

describe('레시피 데이터', () => {
  it('레시피 id가 겹치지 않고 모든 재료가 재료 사전에 있다', async () => {
    const { CATALOG, recipeDetail } = await import('../src');
    const ids = RECIPES.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(RECIPES.map((r) => r.name)).size).toBe(RECIPES.length);
    const keys = new Set(CATALOG.map((c) => c.key));
    const unknown = RECIPES.flatMap((r) => [...r.ingredients, ...(r.optional ?? [])].filter((k) => !keys.has(k)).map((k) => `${r.name}:${k}`));
    expect(unknown).toEqual([]);
    expect(RECIPES.filter((r) => recipeDetail(r).steps.length === 0).map((r) => r.name)).toEqual([]);
    expect(RECIPES.length).toBeGreaterThanOrEqual(180);
    expect(RECIPES.filter((r) => r.kid).length).toBeGreaterThanOrEqual(70);
  });

  it('새 재료 이름도 알아본다', () => {
    expect(findCatalogEntry('오징어채')?.key).toBe('진미채');
    expect(findCatalogEntry('김가루')?.key).toBe('김');
    expect(findCatalogEntry('김치')?.key).toBe('김치');
    expect(findCatalogEntry('황태채')?.key).toBe('북어');
    expect(findCatalogEntry('우동사리')?.key).toBe('우동면');
    expect(findCatalogEntry('메추리알')?.key).toBe('메추리알');
    expect(findCatalogEntry('계란')?.key).toBe('달걀');
  });
});

describe('같은 날 같은 재료', () => {
  it('오늘 같은 이름으로 넣은 재료를 찾는다 (띄어쓰기 무시, 다른 날은 제외)', async () => {
    const { sameDayDuplicates } = await import('../src');
    const s = withFridge([['돼지고기 목살', '육류'], ['대파', '채소']]);
    expect(sameDayDuplicates(s.inventory, '돼지고기목살', TODAY)).toHaveLength(1);
    expect(sameDayDuplicates(s.inventory, '돼지고기', TODAY)).toHaveLength(0);
    expect(sameDayDuplicates(s.inventory, '대파', addDays(TODAY, 1))).toHaveLength(0);
    expect(sameDayDuplicates(s.inventory, '  ', TODAY)).toHaveLength(0);
  });
});

describe('나의 레시피', () => {
  it('재료로 만들 수 있는 메뉴를 모두 찾는다', async () => {
    const { recipesWithIngredient } = await import('../src');
    const list = recipesWithIngredient(RECIPES, '두부');
    expect(list.length).toBeGreaterThan(3);
    expect(list.every((r) => r.ingredients.includes('두부') || r.optional?.includes('두부'))).toBe(true);
  });

  it('추가하면 식단에 쓰이고, 지우면 식단·또 먹기에서 빠진다', async () => {
    const { allRecipes, recipesWithIngredient } = await import('../src');
    let s = withFridge([['우리집소스', '기타']]);
    const recipe = {
      id: 'my:1',
      name: '우리집 소스 덮밥',
      kind: '일품' as const,
      ingredients: ['우리집소스'],
      steps: ['밥을 담는다', '소스를 붓는다'],
    };
    s = reduce(s, { type: 'saveMyRecipe', recipe }, env(TODAY));
    expect(s.myRecipes[0]).toMatchObject({ id: 'my:1', mine: true });
    expect(recipesWithIngredient(allRecipes(s), '우리집소스').map((r) => r.id)).toEqual(['my:1']);
    const used = () => s.plan!.days.flatMap((d) => d.meals).filter((m) => m.recipeId === 'my:1').length;
    // 직접 새로 짜면 나의 레시피도 식단 후보가 된다
    s = { ...s, plan: null };
    s = reduce(s, { type: 'ensurePlan' }, env(TODAY));
    expect(used()).toBeGreaterThan(0);
    s = reduce(s, { type: 'removeMyRecipe', id: 'my:1' }, env(TODAY));
    expect(s.myRecipes).toHaveLength(0);
    expect(used()).toBe(0);
  });
});

describe('재료 고치기·메모·재료 종류', () => {
  it('넣은 재료의 이름·종류·보관·넣은 날짜·메모를 고친다', () => {
    let s = withFridge([['돼지고기', '육류'], ['대파', '채소']]);
    const id = s.inventory[0]!.id;
    s = reduce(s, { type: 'addIngredient', name: '두부', category: '두부·콩', storage: 'fridge', memo: '  반 모 남음 ' }, env(TODAY));
    expect(s.inventory[2]!.memo).toBe('반 모 남음');
    s = reduce(
      s,
      { type: 'updateIngredient', id, patch: { name: '소고기', storage: 'freezer', addedAt: '2026-12-10', memo: '불고기용' } },
      env(TODAY),
    );
    expect(s.inventory[0]).toMatchObject({ id, name: '소고기', category: '육류', storage: 'freezer', addedAt: '2026-12-10', memo: '불고기용' });
    // 미래 날짜는 오늘로, 빈 메모는 지움, 없는 종류는 무시
    s = reduce(s, { type: 'updateIngredient', id, patch: { addedAt: '2027-01-01', memo: ' ', category: '없는종류' } }, env(TODAY));
    expect(s.inventory[0]!.addedAt).toBe(TODAY);
    expect(s.inventory[0]!.memo).toBeUndefined();
    expect(s.inventory[0]!.category).toBe('육류');
  });

  it('메모만 고치면 식단은 그대로', () => {
    let s = withFridge([['돼지고기', '육류'], ['김치', '김치·반찬'], ['두부', '두부·콩']]);
    const plan = s.plan;
    s = reduce(s, { type: 'updateIngredient', id: s.inventory[0]!.id, patch: { memo: '목살' } }, env(TODAY));
    expect(s.plan).toBe(plan);
  });

  it('설정에서 재료 종류를 추가하고 지우면 그 종류 재료는 기타로', () => {
    let s = withFridge([['대파', '채소']]);
    s = reduce(s, { type: 'addCategory', name: ' 소스 ' }, env(TODAY));
    s = reduce(s, { type: 'addCategory', name: '소스' }, env(TODAY));
    s = reduce(s, { type: 'addCategory', name: '채소' }, env(TODAY));
    expect(s.settings.customCategories).toEqual(['소스']);
    expect(s.settings.thresholds.fridge['소스']).toBe(DEFAULT_THRESHOLDS.fridge.기타);
    s = reduce(s, { type: 'addIngredient', name: '굴소스', category: '소스', storage: 'fridge' }, env(TODAY));
    const item = s.inventory.find((i) => i.name === '굴소스')!;
    expect(freshnessOf(item, TODAY, s.settings.thresholds).limit).toBe(7);
    s = reduce(s, { type: 'updateIngredient', id: s.inventory[0]!.id, patch: { category: '소스' } }, env(TODAY));
    expect(s.inventory[0]!.category).toBe('소스');
    s = reduce(s, { type: 'removeCategory', name: '소스' }, env(TODAY));
    expect(s.settings.customCategories).toEqual([]);
    expect(s.inventory.map((i) => i.category)).toEqual(['기타', '기타']);
    expect(s.settings.thresholds.fridge['소스']).toBeUndefined();
  });

  it('예전에 저장한 데이터(메모·추가 종류 없음)도 그대로 불러온다', async () => {
    const { hydrate } = await import('../src');
    const old = {
      version: 1,
      inventory: [
        { id: 'a', name: '대파', category: '채소', storage: 'fridge', addedAt: '2026-12-01' },
        { id: 'b', name: '이상한', category: '모르는종류', storage: 'fridge', addedAt: '2026-12-01', memo: 3 },
      ],
      settings: { slots: ['저녁'], thresholds: DEFAULT_THRESHOLDS, allowShopping: true, kids: false, liked: [] },
    };
    const s = hydrate(old);
    expect(s.settings.customCategories).toEqual([]);
    expect(s.inventory[0]).toEqual(old.inventory[0]);
    expect(s.inventory[1]).toMatchObject({ category: '기타' });
    expect(s.inventory[1]!.memo).toBeUndefined();
  });
});

describe('유통기한', () => {
  it('유통기한이 있으면 넣은 날짜 기준보다 우선해 D-day 와 알림을 정한다', async () => {
    const { ddayLabel, isPriority } = await import('../src');
    let s = withFridge([['김치', '김치·반찬']]);
    const id = s.inventory[0]!.id;
    const th = s.settings.thresholds;
    // 김치는 기본 30일 기준이라 오늘은 여유 있음
    expect(freshnessOf(s.inventory[0]!, TODAY, th).status).toBe('ok');
    s = reduce(s, { type: 'updateIngredient', id, patch: { expiresAt: '2026-12-16' } }, env(TODAY));
    const f = freshnessOf(s.inventory[0]!, TODAY, th);
    expect(f).toMatchObject({ byExpiry: true, remaining: 2, status: 'soon' });
    expect(ddayLabel(f.remaining)).toBe('D-2');
    expect(isPriority(s.inventory[0]!, th)).toBe(true);
    expect(freshnessOf(s.inventory[0]!, '2026-12-16', th).status).toBe('soon');
    expect(ddayLabel(freshnessOf(s.inventory[0]!, '2026-12-16', th).remaining)).toBe('D-day');
    expect(freshnessOf(s.inventory[0]!, '2026-12-17', th).status).toBe('old');
    // 고기라도 유통기한이 넉넉하면 자동 우선 소진이 아니다
    s = reduce(s, { type: 'addIngredient', name: '돼지고기', category: '육류', storage: 'fridge', expiresAt: '2026-12-30' }, env(TODAY));
    const pork = s.inventory.find((i) => i.name === '돼지고기')!;
    expect(pork.expiresAt).toBe('2026-12-30');
    expect(isPriority(pork, th)).toBe(false);
    expect(freshnessOf(pork, '2026-12-20', th).status).toBe('ok');
    // 지우면 원래 기준으로
    s = reduce(s, { type: 'updateIngredient', id, patch: { expiresAt: '' } }, env(TODAY));
    expect(s.inventory[0]!.expiresAt).toBeUndefined();
    expect(freshnessOf(s.inventory[0]!, TODAY, th).byExpiry).toBe(false);
  });
});
