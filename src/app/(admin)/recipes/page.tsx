import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getAllRecipesAdmin } from "@/actions/recipe";
import { AdminRecipesClient } from "@/components/admin/AdminRecipesClient";
import { todayInParis } from "@/lib/expiry";
import { getInventory, toUsableStock } from "@/lib/inventory";
import { mealSummary } from "@/lib/meal-summary";
import { computeAvailability, groupStock } from "@/lib/recipe-availability";

export const metadata: Metadata = { title: "Recipes — Admin" };

interface RecipesPageProps {
  searchParams: Promise<{ recipe?: string | string[] }>;
}

export default async function AdminRecipesPage({ searchParams }: RecipesPageProps) {
  // Links to the old desktop side drawer.
  const { recipe: slug } = await searchParams;
  if (typeof slug === "string" && slug) redirect(`/recipes/${encodeURIComponent(slug)}`);

  const [rows, items] = await Promise.all([getAllRecipesAdmin(), getInventory()]);
  const today = todayInParis();
  const packs = toUsableStock(items, today);
  const unlinked = items.filter((i) => !i.product.ingredientId).length;
  const stock = groupStock(packs);
  const recipes = rows.map((recipe) => {
    if (packs.length === 0) return recipe;
    const { level, missing, firstExpiry } = computeAvailability(recipe.ingredients, stock);
    return { ...recipe, availability: { level, missing, firstExpiry } };
  });

  return (
    <Suspense>
      <AdminRecipesClient recipes={recipes} meal={mealSummary(recipes, packs, today)} stocked={items.length > 0} unlinked={unlinked} />
    </Suspense>
  );
}
