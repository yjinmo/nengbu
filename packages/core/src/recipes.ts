import { RECIPE_SOURCES, RECIPE_STEPS } from './recipeSteps';
import { MORE_RECIPES } from './recipesMore';
import { EXTRA_RECIPES } from './recipesExtra';
import { isKitRecipeId, kitRecipe, KIT_PREFIX } from './mealkit';
import type { Recipe } from './types';

const 겨울 = [12, 1, 2];
const 봄 = [3, 4, 5];
const 여름 = [6, 7, 8];
const 가을 = [9, 10, 11];

/**
 * 기본 레시피 목록. ingredients 는 catalog.ts 의 key 를 사용한다.
 * 쌀·기본 양념(seasonings)은 집에 늘 있다고 가정한다.
 */
const BASE_RECIPES: Recipe[] = [
  // ── 사계절 ───────────────────────────────
  { id: 'kimchi-jjigae', name: '김치찌개', kind: '국·찌개', ingredients: ['김치', '돼지고기'], optional: ['두부', '대파', '양파'], seasonings: ['고춧가루', '마늘'], spicy: true },
  { id: 'tuna-kimchi-jjigae', name: '참치김치찌개', kind: '국·찌개', ingredients: ['김치', '참치캔'], optional: ['두부', '대파'], seasonings: ['고춧가루'], spicy: true },
  { id: 'doenjang-jjigae', name: '된장찌개', kind: '국·찌개', ingredients: ['두부', '애호박'], optional: ['양파', '감자', '청양고추', '버섯'], seasonings: ['된장', '마늘'] },
  { id: 'sundubu', name: '순두부찌개', kind: '국·찌개', ingredients: ['순두부', '달걀'], optional: ['바지락', '대파', '돼지고기'], seasonings: ['고춧가루', '마늘'], spicy: true },
  { id: 'miyeokguk', name: '소고기미역국', kind: '국·찌개', ingredients: ['미역', '소고기'], seasonings: ['국간장', '참기름', '마늘'], kid: true },
  { id: 'beef-radish-soup', name: '소고기뭇국', kind: '국·찌개', ingredients: ['소고기', '무'], optional: ['대파'], seasonings: ['국간장', '마늘'], kid: true },
  { id: 'kongnamul-guk', name: '콩나물국', kind: '국·찌개', ingredients: ['콩나물'], optional: ['대파', '청양고추'], seasonings: ['소금', '마늘'], slots: ['아침', '점심', '저녁'], kid: true },
  { id: 'egg-soup', name: '달걀국', kind: '국·찌개', ingredients: ['달걀', '대파'], seasonings: ['국간장'], slots: ['아침', '저녁'], kid: true },
  { id: 'jeyuk', name: '제육볶음', kind: '일품', ingredients: ['돼지고기', '양파'], optional: ['대파', '당근', '양배추'], seasonings: ['고추장', '고춧가루', '설탕'], slots: ['점심', '저녁'], spicy: true },
  { id: 'bulgogi', name: '소불고기', kind: '일품', ingredients: ['소고기', '양파'], optional: ['당근', '대파', '버섯'], seasonings: ['간장', '설탕', '참기름'], slots: ['점심', '저녁'], kid: true },
  { id: 'dakbokkeumtang', name: '닭볶음탕', kind: '일품', ingredients: ['닭고기', '감자', '양파'], optional: ['당근', '대파'], seasonings: ['고추장', '고춧가루', '간장'], slots: ['저녁'], spicy: true },
  { id: 'curry', name: '카레라이스', kind: '일품', ingredients: ['카레가루', '감자', '양파'], optional: ['당근', '돼지고기'], slots: ['점심', '저녁'], kid: true },
  { id: 'kimchi-fried-rice', name: '김치볶음밥', kind: '밥', ingredients: ['김치'], optional: ['햄', '달걀', '대파'], seasonings: ['식용유', '참기름'], slots: ['아침', '점심'], spicy: true },
  { id: 'egg-fried-rice', name: '달걀볶음밥', kind: '밥', ingredients: ['달걀', '대파'], optional: ['당근', '햄'], seasonings: ['간장', '식용유'], slots: ['아침', '점심'], kid: true },
  { id: 'omurice', name: '오므라이스', kind: '밥', ingredients: ['달걀', '양파'], optional: ['햄', '당근', '애호박'], seasonings: ['케첩'], slots: ['점심'], kid: true },
  { id: 'gyeranmari', name: '달걀말이', kind: '반찬', ingredients: ['달걀'], optional: ['대파', '당근'], seasonings: ['소금'], slots: ['아침', '점심', '저녁'], kid: true },
  { id: 'gyeranjjim', name: '달걀찜', kind: '반찬', ingredients: ['달걀'], optional: ['대파'], seasonings: ['새우젓'], slots: ['아침', '저녁'], kid: true },
  { id: 'dubu-jorim', name: '두부조림', kind: '반찬', ingredients: ['두부'], optional: ['대파', '청양고추'], seasonings: ['간장', '고춧가루'], kid: true },
  { id: 'gamja-jorim', name: '감자조림', kind: '반찬', ingredients: ['감자'], optional: ['양파', '당근'], seasonings: ['간장', '물엿'], kid: true },
  { id: 'eomuk-bokkeum', name: '어묵볶음', kind: '반찬', ingredients: ['어묵', '양파'], optional: ['당근', '청양고추'], seasonings: ['간장', '물엿'], kid: true },
  { id: 'japchae', name: '잡채', kind: '일품', ingredients: ['당면', '시금치', '당근'], optional: ['돼지고기', '버섯', '양파'], seasonings: ['간장', '설탕', '참기름'], slots: ['점심', '저녁'], kid: true },
  { id: 'tteokbokki', name: '떡볶이', kind: '간편식', ingredients: ['떡', '어묵'], optional: ['대파', '양배추', '달걀'], seasonings: ['고추장', '설탕'], slots: ['점심'], spicy: true },
  { id: 'bibim-guksu', name: '비빔국수', kind: '면', ingredients: ['소면', '김치'], optional: ['오이', '달걀'], seasonings: ['고추장', '식초', '설탕'], slots: ['점심'], spicy: true },
  { id: 'ramyeon', name: '달걀라면', kind: '면', ingredients: ['라면', '달걀'], optional: ['대파', '김치'], slots: ['점심'], spicy: true },
  { id: 'toast', name: '달걀토스트', kind: '간편식', ingredients: ['식빵', '달걀'], optional: ['양배추', '햄', '치즈'], seasonings: ['버터', '케첩'], slots: ['아침'], kid: true },
  { id: 'chicken-salad', name: '닭가슴살샐러드', kind: '간편식', ingredients: ['닭가슴살', '상추'], optional: ['토마토', '오이', '파프리카'], seasonings: ['드레싱'], slots: ['아침', '점심'] },
  { id: 'mandu-guk', name: '만둣국', kind: '국·찌개', ingredients: ['만두', '달걀'], optional: ['대파', '떡'], seasonings: ['국간장'], slots: ['아침', '점심'], kid: true },
  { id: 'gochujang-pasta', name: '토마토 스파게티', kind: '면', ingredients: ['스파게티면', '토마토', '양파'], optional: ['베이컨', '버섯'], seasonings: ['올리브유', '소금'], slots: ['점심', '저녁'], kid: true },
  { id: 'sigeumchi-namul', name: '시금치나물', kind: '반찬', ingredients: ['시금치'], seasonings: ['국간장', '참기름', '깨'], months: [11, 12, 1, 2, 3], kid: true },
  { id: 'godeungeo-gui', name: '고등어구이', kind: '반찬', ingredients: ['고등어'], seasonings: ['소금', '식용유'], slots: ['점심', '저녁'], kid: true },
  { id: 'myeolchi-bokkeum', name: '멸치볶음', kind: '반찬', ingredients: ['멸치'], optional: ['청양고추'], seasonings: ['간장', '물엿'], kid: true },

  // ── 겨울 ─────────────────────────────────
  { id: 'gulgukbap', name: '굴국밥', kind: '국·찌개', ingredients: ['굴', '무'], optional: ['부추', '대파', '배추', '콩나물', '달걀'], seasonings: ['국간장', '마늘'], months: [11, ...겨울], slots: ['아침', '점심', '저녁'] },
  { id: 'gul-jeon', name: '굴전', kind: '반찬', ingredients: ['굴', '달걀'], seasonings: ['부침가루'], months: [11, ...겨울], slots: ['저녁'], kid: true },
  { id: 'dongtae-jjigae', name: '동태찌개', kind: '국·찌개', ingredients: ['동태', '무'], optional: ['두부', '대파', '청양고추'], seasonings: ['고춧가루', '마늘'], months: 겨울, slots: ['저녁'], spicy: true },
  { id: 'daegu-tang', name: '대구맑은탕', kind: '국·찌개', ingredients: ['대구', '무'], optional: ['미나리', '두부'], seasonings: ['국간장', '마늘'], months: 겨울, slots: ['저녁'], kid: true },
  { id: 'kkomak-muchim', name: '꼬막무침', kind: '반찬', ingredients: ['꼬막'], optional: ['대파', '청양고추'], seasonings: ['간장', '고춧가루', '참기름'], months: [...겨울, 3], spicy: true },
  { id: 'maesaengi-guk', name: '매생이굴국', kind: '국·찌개', ingredients: ['매생이', '굴'], seasonings: ['국간장', '참기름', '마늘'], months: 겨울, slots: ['아침', '저녁'] },
  { id: 'mu-saengchae', name: '무생채', kind: '반찬', ingredients: ['무'], seasonings: ['고춧가루', '식초', '설탕'], months: [11, ...겨울], spicy: true },
  { id: 'godeungeo-mu-jorim', name: '고등어무조림', kind: '일품', ingredients: ['고등어', '무'], optional: ['대파', '청양고추'], seasonings: ['간장', '고춧가루'], months: [10, 11, 12, 1], slots: ['저녁'], spicy: true },
  { id: 'baechu-doenjangguk', name: '배추된장국', kind: '국·찌개', ingredients: ['배추'], optional: ['대파', '멸치'], seasonings: ['된장'], months: [11, ...겨울], slots: ['아침', '저녁'], kid: true },
  { id: 'siraegi-doenjangguk', name: '시래기된장국', kind: '국·찌개', ingredients: ['시래기'], optional: ['멸치', '대파'], seasonings: ['된장'], months: [11, ...겨울], slots: ['아침', '저녁'] },
  { id: 'patjuk', name: '팥죽', kind: '일품', ingredients: ['팥'], seasonings: ['찹쌀가루', '소금', '설탕'], months: [12], slots: ['아침', '점심'], kid: true },
  { id: 'broccoli-tofu', name: '브로콜리두부무침', kind: '반찬', ingredients: ['브로콜리', '두부'], seasonings: ['소금', '참기름', '깨'], months: [11, ...겨울], kid: true },
  { id: 'tteokguk', name: '떡국', kind: '국·찌개', ingredients: ['떡', '소고기', '달걀'], optional: ['대파'], seasonings: ['국간장'], months: [12, 1], slots: ['아침', '점심'], kid: true },

  // ── 봄 ───────────────────────────────────
  { id: 'naengi-doenjangguk', name: '냉이된장국', kind: '국·찌개', ingredients: ['냉이'], optional: ['두부', '바지락'], seasonings: ['된장'], months: [2, 3, 4], slots: ['아침', '저녁'] },
  { id: 'dallae-bibimbap', name: '달래간장 비빔밥', kind: '밥', ingredients: ['달래', '달걀'], seasonings: ['간장', '참기름'], months: [3, 4], slots: ['점심'] },
  { id: 'jjukkumi-bokkeum', name: '쭈꾸미볶음', kind: '일품', ingredients: ['쭈꾸미', '양파'], optional: ['대파', '양배추'], seasonings: ['고추장', '고춧가루'], months: [3, 4, 5], slots: ['저녁'], spicy: true },
  { id: 'bomdong-geotjeori', name: '봄동겉절이', kind: '반찬', ingredients: ['배추'], seasonings: ['고춧가루', '액젓', '참기름'], months: [2, 3], spicy: true },
  { id: 'bajirak-kalguksu', name: '바지락칼국수', kind: '면', ingredients: ['칼국수면', '바지락'], optional: ['애호박', '대파'], seasonings: ['국간장', '마늘'], months: 봄, slots: ['점심'] },
  { id: 'minari-muchim', name: '미나리무침', kind: '반찬', ingredients: ['미나리'], seasonings: ['고추장', '식초'], months: [3, 4], spicy: true },

  // ── 여름 ─────────────────────────────────
  { id: 'oi-naengguk', name: '오이냉국', kind: '국·찌개', ingredients: ['오이', '미역'], seasonings: ['식초', '설탕', '국간장'], months: 여름 },
  { id: 'kongguksu', name: '콩국수', kind: '면', ingredients: ['소면', '콩물', '오이'], seasonings: ['소금'], months: 여름, slots: ['점심'], kid: true },
  { id: 'samgyetang', name: '삼계탕', kind: '일품', ingredients: ['닭고기'], optional: ['대파'], seasonings: ['마늘', '찹쌀', '소금'], months: [7, 8], slots: ['저녁'], kid: true },
  { id: 'gaji-bokkeum', name: '가지볶음', kind: '반찬', ingredients: ['가지'], optional: ['양파', '대파'], seasonings: ['간장', '마늘'], months: [6, 7, 8, 9], kid: true },
  { id: 'aehobak-jeon', name: '애호박전', kind: '반찬', ingredients: ['애호박', '달걀'], seasonings: ['부침가루'], months: [6, 7, 8], kid: true },
  { id: 'yeolmu-bibimbap', name: '열무비빔밥', kind: '밥', ingredients: ['열무', '달걀'], seasonings: ['고추장', '참기름'], months: [6, 7, 8], slots: ['점심'], spicy: true },

  // ── 가을 ─────────────────────────────────
  { id: 'beoseot-bulgogi', name: '버섯불고기', kind: '일품', ingredients: ['소고기', '버섯', '양파'], seasonings: ['간장', '설탕', '참기름'], months: 가을, slots: ['저녁'], kid: true },
  { id: 'kkotge-tang', name: '꽃게탕', kind: '국·찌개', ingredients: ['꽃게', '무'], optional: ['애호박', '대파'], seasonings: ['된장', '고춧가루'], months: [9, 10], slots: ['저녁'], spicy: true },
  { id: 'yeongeun-jorim', name: '연근조림', kind: '반찬', ingredients: ['연근'], seasonings: ['간장', '물엿', '깨'], months: [10, 11, 12], kid: true },
  { id: 'toran-guk', name: '토란국', kind: '국·찌개', ingredients: ['토란', '소고기'], optional: ['대파'], seasonings: ['국간장'], months: [9, 10] },
  { id: 'saeu-gui', name: '대하 소금구이', kind: '일품', ingredients: ['새우'], seasonings: ['굵은소금'], months: [9, 10, 11], slots: ['저녁'], kid: true },
  { id: 'goguma-bap', name: '고구마밥', kind: '밥', ingredients: ['고구마'], seasonings: ['쌀'], months: [9, 10, 11, 12], slots: ['아침', '점심'], kid: true },
];

export const RECIPES: Recipe[] = [...BASE_RECIPES, ...MORE_RECIPES, ...EXTRA_RECIPES];

export function recipeById(recipes: Recipe[], id: string): Recipe | undefined {
  // 밀키트 메뉴는 냉장고에서 빠진 뒤에도 이름을 보여 줄 수 있게 id 로 만든다
  return recipes.find((r) => r.id === id) ?? (isKitRecipeId(id) ? kitRecipe(id.slice(KIT_PREFIX.length)) : undefined);
}

/** 나의 레시피 id 앞머리 */
export const MY_PREFIX = 'my:';

export function isMyRecipeId(id: string): boolean {
  return id.startsWith(MY_PREFIX);
}

/** 이 재료가 꼭 필요하거나 있으면 좋은 메뉴 모두 */
export function recipesWithIngredient(recipes: Recipe[], key: string): Recipe[] {
  return recipes.filter((r) => r.ingredients.includes(key) || !!r.optional?.includes(key));
}

export function isSeasonal(recipe: Recipe, month: number): boolean {
  return !!recipe.months?.includes(month);
}

export interface RecipeDetail {
  steps: string[];
  /** 직접 참고한 레시피 페이지 */
  source?: string;
  /** 유튜브 레시피 영상 검색 */
  youtubeUrl: string;
  /** 만개의레시피 검색 */
  webUrl: string;
}

export function recipeDetail(recipe: Recipe): RecipeDetail {
  const q = encodeURIComponent(`${recipe.name} 레시피`);
  return {
    steps: recipe.steps ?? RECIPE_STEPS[recipe.id] ?? [],
    source: RECIPE_SOURCES[recipe.id],
    youtubeUrl: `https://www.youtube.com/results?search_query=${q}`,
    webUrl: `https://www.10000recipe.com/recipe/list.html?q=${encodeURIComponent(recipe.name)}`,
  };
}

/** 기본 레시피 + 나의 레시피 */
export function allRecipes(state: { myRecipes: Recipe[] }): Recipe[] {
  return state.myRecipes.length ? [...RECIPES, ...state.myRecipes] : RECIPES;
}
