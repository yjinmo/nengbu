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
  '기타',
] as const;
export type Category = (typeof CATEGORIES)[number];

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
}

export const MEAL_SLOTS = ['아침', '점심', '저녁'] as const;
export type MealSlot = (typeof MEAL_SLOTS)[number];

export type DishKind = '밥' | '국·찌개' | '반찬' | '면' | '일품' | '간편식';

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
}

export interface PlannedMeal {
  slot: MealSlot;
  recipeId: string;
  /** 냉장고에 없어 사야 하는 재료 (카탈로그 키) */
  missing: string[];
  /** 재료 변경으로 자동 교체된 메뉴면 이전 메뉴 id */
  replacedFrom?: string;
}

export interface PlanDay {
  date: ISODate;
  meals: PlannedMeal[];
}

export interface WeeklyPlan {
  startDate: ISODate;
  days: PlanDay[];
}

export type FreshnessThresholds = Record<StorageType, Record<Category, number>>;

export interface Settings {
  slots: MealSlot[];
  /** 보관 경과 일수 기준 (이 일수가 지나면 '오래됨') */
  thresholds: FreshnessThresholds;
  /** 냉장고 재료만으로 부족하면 재료를 사서 만드는 제철 메뉴도 넣을지 */
  allowShopping: boolean;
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
}
