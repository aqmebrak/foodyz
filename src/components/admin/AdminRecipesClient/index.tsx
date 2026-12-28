"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { useRecentRecipes } from "@/hooks/use-recent-recipes";
import type { MealSummary } from "@/lib/meal-summary";
import {
  clearSheetFilters,
  countActiveFilters,
  countVisible,
  filterRecipes,
  hasAnyFilter,
  parseFilters,
  type RecipeFilterState,
  serializeFilters,
} from "@/lib/recipe-filters";

import { MealPanel } from "./MealPanel";
import { RecentRecipes } from "./RecentRecipes";
import { RecipeFilters } from "./RecipeFilters";
import { RecipeRow } from "./RecipeRow";
import type { Recipe } from "./types";

interface AdminRecipesClientProps {
  recipes: Recipe[];
  meal: MealSummary;
  /** There is food at home, so the meal question is worth asking. */
  stocked: boolean;
  /** Packs at home not linked to an ingredient: recipes can't see them. */
  unlinked: number;
}

export function AdminRecipesClient({ recipes, meal, stocked, unlinked }: AdminRecipesClientProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [filters, setFilters] = useState<RecipeFilterState>(() => parseFilters(searchParams));

  const recentSlugs = useRecentRecipes();

  const uniqueTags = useMemo(
    () => [...new Set(recipes.flatMap((r) => r.tags.map((rt) => rt.tag.name)))].sort(),
    [recipes],
  );
  const filtered = useMemo(() => filterRecipes(recipes, filters), [recipes, filters]);
  const filtersActive = hasAnyFilter(filters);
  // Nothing narrows the list but "what we can cook": only then is an empty list the stock's doing.
  const onlyHome =
    filters.home && !filters.q.trim() && !filters.tag && countActiveFilters({ ...filters, drafts: false }) === 0;
  const recent = useMemo(
    () =>
      recentSlugs
        .map((slug) => recipes.find((r) => r.slug === slug && r.published))
        .filter((r): r is Recipe => !!r),
    [recentSlugs, recipes],
  );

  // Mirror filters into the URL (debounced), without a server round-trip, so back-navigation restores them.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => {
      const params = new URLSearchParams(serializeFilters(filters));
      const qs = params.toString();
      window.history.replaceState(window.history.state, "", qs ? `${pathname}?${qs}` : pathname);
    }, 300);
    return () => clearTimeout(t);
  }, [filters, pathname]);

  function patchFilters(patch: Partial<RecipeFilterState>) {
    setFilters((f) => ({ ...f, ...patch }));
  }

  function clearSheet() {
    setFilters(clearSheetFilters);
  }

  function clearFilters() {
    setFilters({ q: "", tag: "", diff: "", time: 0, serv: "", drafts: false, home: false });
  }

  const newRecipeButton = (
    <Button asChild className="h-11 rounded-lg bg-basil px-4 text-base font-semibold hover:bg-basil/90">
      <Link href="/recipes/new" aria-label="New recipe">
        <Plus className="size-5" />
        <span>
          New<span className="max-md:hidden"> recipe</span>
        </span>
      </Link>
    </Button>
  );

  return (
    <div className="w-full px-4 pb-6 md:p-8">
      <div className="flex items-end justify-between pt-5 md:mb-2 md:pt-0">
        <div>
          <h1 className="font-display text-3xl font-semibold text-ink">Recipes</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">{countVisible(recipes, filters.drafts)} total</p>
        </div>
        {newRecipeButton}
      </div>

      {(stocked || filters.home) && (
        <MealPanel summary={meal} active={filters.home} onToggle={() => patchFilters({ home: !filters.home })} />
      )}

      <RecipeFilters
        filters={filters}
        tags={uniqueTags}
        resultCount={filtered.length}
        onChange={patchFilters}
        onClear={clearSheet}
      />

      {recipes.length === 0 ? (
        <div className="py-20 text-center">
          <p className="font-display text-xl font-semibold text-ink">No recipes yet</p>
          <Button asChild className="mt-4 h-12 rounded-lg bg-basil px-6 text-base hover:bg-basil/90">
            <Link href="/recipes/new">Create a recipe</Link>
          </Button>
        </div>
      ) : (
        <>
          {!filtersActive && <div className="mt-2"><RecentRecipes recipes={recent} /></div>}
          {filtered.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-base text-ink/70">
                {filters.q.trim()
                  ? `No recipes match “${filters.q.trim()}”`
                  : onlyHome
                    ? "Nothing to cook from what’s at home"
                    : "No recipes match these filters"}
              </p>
              {onlyHome && unlinked > 0 && (
                <Link
                  href="/inventory?filter=unlinked"
                  className="mt-1 inline-flex min-h-11 items-center text-base font-medium text-basil underline underline-offset-4"
                >
                  {unlinked === 1
                    ? "1 pack isn’t linked to an ingredient"
                    : `${unlinked} packs aren’t linked to an ingredient`}
                </Link>
              )}
              <Button
                type="button"
                variant="outline"
                className="mx-auto mt-4 flex h-12 rounded-lg px-6 text-base"
                onClick={clearFilters}
              >
                Clear filters
              </Button>
            </div>
          ) : (
            <ul className="mt-1 grid md:grid-cols-2 md:gap-x-8 xl:grid-cols-3">
              {filtered.map((recipe) => (
                <RecipeRow key={recipe.id} recipe={recipe} />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
