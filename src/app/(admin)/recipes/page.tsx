import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getAllRecipesAdmin } from "@/actions/recipe";
import { AdminRecipesClient } from "@/components/admin/AdminRecipesClient";
import { getUsableStock } from "@/lib/inventory";
import { computeAvailability, groupStock } from "@/lib/recipe-availability";

export const metadata: Metadata = { title: "Recipes — Admin" };

interface RecipesPageProps {
  searchParams: Promise<{ recipe?: string | string[] }>;
}

export default async function AdminRecipesPage({ searchParams }: RecipesPageProps) {
  // Links to the old desktop side drawer.
  const { recipe: slug } = await searchParams;
  if (typeof slug === "string" && slug) redirect(`/recipes/${encodeURIComponent(slug)}`);

  const [rows, packs] = await Promise.all([getAllRecipesAdmin(), getUsableStock()]);
  const stock = groupStock(packs);
  const recipes = rows.map((recipe) => {
    if (packs.length === 0) return recipe;
    const { level, missing, firstExpiry } = computeAvailability(recipe.ingredients, stock);
    return { ...recipe, availability: { level, missing, firstExpiry } };
  });

  return (
    <Suspense>
      <AdminRecipesClient recipes={recipes} />
    </Suspense>
  );
}
