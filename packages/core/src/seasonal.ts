import { buildPantry, missingFor } from './pantry';
import type { Ingredient, Recipe } from './types';

export interface SeasonalRecommendation {
  recipe: Recipe;
  have: string[];
  missing: string[];
}

/** 이번 달 제철 메뉴와, 만들려면 사야 하는 재료 (바로 만들 수 있는 것부터) */
export function seasonalRecommendations(
  inventory: Ingredient[],
  recipes: Recipe[],
  month: number,
): SeasonalRecommendation[] {
  const pantry = buildPantry(inventory);
  return recipes
    .filter((r) => r.months?.includes(month))
    .map((recipe) => {
      const missing = missingFor(recipe.ingredients, pantry);
      const have = recipe.ingredients.filter((k) => !missing.includes(k));
      return { recipe, have, missing };
    })
    .sort((a, b) => a.missing.length - b.missing.length || b.have.length - a.have.length);
}
