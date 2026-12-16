import {
  Apple,
  Bean,
  Beef,
  Carrot,
  Egg,
  Fish,
  House,
  Moon,
  Package,
  PackageOpen,
  Refrigerator,
  Shapes,
  Snowflake,
  Soup,
  Sun,
  Sunrise,
  Tag,
  Wheat,
  type LucideIcon,
  type LucideProps,
} from 'lucide-react';
import type { BuiltinCategory, Category, MealSlot, StorageType } from '@nengbu/core';

export const STORAGE_ICON: Record<StorageType, LucideIcon> = {
  fridge: Refrigerator,
  freezer: Snowflake,
  room: House,
};

export const CATEGORY_ICON: Record<BuiltinCategory, LucideIcon> = {
  채소: Carrot,
  과일: Apple,
  육류: Beef,
  해산물: Fish,
  '달걀·유제품': Egg,
  '두부·콩': Bean,
  '김치·반찬': Soup,
  가공식품: Package,
  '곡류·면': Wheat,
  밀키트: PackageOpen,
  기타: Shapes,
};

/** 재료 종류 아이콘. 직접 추가한 종류는 태그 모양 */
export function categoryIcon(category: Category): LucideIcon {
  return (CATEGORY_ICON as Record<string, LucideIcon>)[category] ?? Tag;
}

export const SLOT_ICON: Record<MealSlot, LucideIcon> = {
  아침: Sunrise,
  점심: Sun,
  저녁: Moon,
};

/** 글자 옆에 붙는 작은 아이콘. 스크린리더에는 읽히지 않는다. */
export function Ic({ as: Icon, size = 16, ...rest }: { as: LucideIcon } & LucideProps) {
  return <Icon className="ic" size={size} strokeWidth={2} aria-hidden focusable={false} {...rest} />;
}
