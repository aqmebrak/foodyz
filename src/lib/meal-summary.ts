import { daysUntil } from "@/lib/expiry";
import type { StockPack } from "@/lib/recipe-availability";
import { type FilterableRecipe, isHousehold } from "@/lib/recipe-filters";

/** Food due within this many days is worth naming. */
const SOON_DAYS = 3;
const MAX_NAMED = 2;

type MealRecipe = Pick<FilterableRecipe, "published" | "tags" | "availability"> & {
  ingredients: Array<{ ingredientId: string; ingredient: { name: string } }>;
};

export interface MealSummary {
  /** Recipes that can be cooked, or nearly. */
  count: number;
  /** Ingredients of those recipes to use first, soonest first. */
  useSoon: string[];
}

export function mealSummary(recipes: MealRecipe[], packs: StockPack[], today: string): MealSummary {
  const meals = recipes.filter((r) => r.published && !isHousehold(r) && (r.availability?.level ?? "none") !== "none");
  const names = new Map(meals.flatMap((r) => r.ingredients.map((i) => [i.ingredientId, i.ingredient.name] as const)));
  const due = packs
    .flatMap((p) => (p.expiresAt && daysUntil(p.expiresAt, today) <= SOON_DAYS ? [{ id: p.ingredientId, date: p.expiresAt }] : []))
    .sort((a, b) => a.date.localeCompare(b.date));
  const useSoon = [...new Set(due.flatMap((d) => names.get(d.id) ?? []))].slice(0, MAX_NAMED);
  return { count: meals.length, useSoon };
}
