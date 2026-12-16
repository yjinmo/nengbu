/** 보관 방식 */
export type StorageType = 'fridge' | 'freezer' | 'room';

export const STORAGE_TYPES: StorageType[] = ['fridge', 'freezer', 'room'];

export const STORAGE_LABEL: Record<StorageType, string> = {
  fridge: '냉장',
  freezer: '냉동',
  room: '실온',
};

/** 문장 속 위치 이름: 냉장실 / 냉동실 / 실온 */
export const STORAGE_PLACE: Record<StorageType, string> = {
  fridge: '냉장실',
  freezer: '냉동실',
  room: '실온',
};

/** 재료 종류 */
export const CATEGORIES = [
  '채소',
  '과일',
  '육류',
  '해산물',
  '달걀·유제품',
  '두부·콩',
  '김치·반찬',
  '가공식품',
  '곡류·면',
  '밀키트',
  '기타',
] as const;
/** 앱에 처음부터 있는 재료 종류 */
export type BuiltinCategory = (typeof CATEGORIES)[number];
/** 재료 종류: 기본 종류 또는 설정에서 직접 추가한 종류 */
export type Category = string;

/** 날짜는 모두 로컬 기준 'YYYY-MM-DD' 문자열 */
export type ISODate = string;

/** 냉장고에 있는 재료. 양은 기록하지 않는다. */
export interface Ingredient {
  id: string;
  name: string;
  category: Category;
  storage: StorageType;
  /** 입력한 날짜 (자동 기록) */
  addedAt: ISODate;
  /** 우선 소진: true/false 는 직접 정한 값, 없으면 금방 상하는 재료일 때 자동 */
  priority?: boolean;
  /** 유통기한 (선택). 있으면 넣은 날짜 기준 대신 이 날짜로 D-day 와 알림을 정한다 */
  expiresAt?: ISODate;
  /** 사용자가 적은 메모 (예: 반 개 남음, 유통기한 12/20) */
  memo?: string;
}

export const MEAL_SLOTS = ['아침', '점심', '저녁'] as const;
export type MealSlot = (typeof MEAL_SLOTS)[number];

export type DishKind = '밥' | '국·찌개' | '반찬' | '면' | '일품' | '간편식' | '밀키트';

export interface Recipe {
  id: string;
  name: string;
  kind: DishKind;
  /** 꼭 필요한 재료 (카탈로그 키) */
  ingredients: string[];
  /** 있으면 좋은 재료 (없어도 만들 수 있음) */
  optional?: string[];
  /** 집에 늘 있다고 가정하는 양념 (표시용) */
  seasonings?: string[];
  /** 제철 월 (1~12). 없으면 사계절 메뉴 */
  months?: number[];
  /** 어울리는 끼니. 없으면 모든 끼니 */
  slots?: MealSlot[];
  /** 매운 메뉴 (어린이 설정 시 제외) */
  spicy?: boolean;
  /** 아이들이 잘 먹는 메뉴 (어린이 설정 시 우선) */
  kid?: boolean;
  /** 사용자가 직접 적은 만드는 법 (나의 레시피) */
  steps?: string[];
  /** 사용자가 직접 추가한 나의 레시피 */
  mine?: boolean;
}

export interface PlannedMeal {
  slot: MealSlot;
  recipeId: string;
  /** 냉장고에 없어 사야 하는 재료 (카탈로그 키) */
  missing: string[];
  /** 재료 변경으로 자동 교체된 메뉴면 이전 메뉴 id */
  replacedFrom?: string;
  /** 사용자가 직접 고른 메뉴 (추천 식단·또 먹기) */
  chosen?: boolean;
  /** 맛있어서 또 먹기로 넣은 메뉴 */
  again?: boolean;
}

export interface PlanDay {
  date: ISODate;
  meals: PlannedMeal[];
}

export interface WeeklyPlan {
  startDate: ISODate;
  days: PlanDay[];
}

/** 보관 방식별·종류별 기준 일수. 직접 추가한 종류도 들어간다 */
export type FreshnessThresholds = Record<StorageType, Record<string, number>>;

export interface Settings {
  slots: MealSlot[];
  /** 보관 경과 일수 기준 (이 일수가 지나면 '오래됨') */
  thresholds: FreshnessThresholds;
  /** 추천 식단(재료를 조금 사면 만들 수 있는 메뉴) 보여주기 */
  allowShopping: boolean;
  /** 어린이가 있음: 매운 메뉴 제외, 아이 선호 메뉴 우선 */
  kids: boolean;
  /** 좋아하는 재료 (재료 사전 키 또는 이름). 이 재료가 들어간 메뉴를 더 자주 넣는다 */
  liked: string[];
  /** 설정에서 직접 추가한 재료 종류 (기본 종류 뒤에 붙는다) */
  customCategories: string[];
}

export interface ShoppingItem {
  id: string;
  name: string;
  /** 어떤 메뉴 때문에 필요한지 */
  forRecipes: string[];
  done: boolean;
}

export interface AppState {
  version: 1;
  inventory: Ingredient[];
  plan: WeeklyPlan | null;
  settings: Settings;
  shopping: ShoppingItem[];
  /** 다음 주 식단에 넣을 메뉴 (새 주 식단을 짤 때 반영하고 비움) */
  nextWeek: string[];
  /** 사용자가 직접 넣은, 재료 사전에 없는 이름 (자동완성에 추가) */
  customNames: CustomName[];
  /** 또 먹기로 고른 메뉴 모음 (메모와 함께) */
  favorites: Favorite[];
  /** 사용자가 직접 추가한 레시피 (식단에도 들어간다) */
  myRecipes: Recipe[];
}

export interface Favorite {
  recipeId: string;
  memo: string;
  /** 처음 또 먹기로 고른 날 */
  addedAt: ISODate;
  /** 마지막으로 또 먹기로 고른 날 */
  lastAt: ISODate;
  /** 또 먹기로 고른 횟수 */
  count: number;
}

export interface CustomName {
  name: string;
  category: Category;
  storage: StorageType;
}
