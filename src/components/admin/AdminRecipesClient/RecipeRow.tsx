"use client";

import Image from "next/image";
import Link from "next/link";

import { cn, formatDuration } from "@/lib/utils";

import type { Recipe } from "./types";

const difficultyLabel: Record<string, string> = { EASY: "Easy", MEDIUM: "Medium", HARD: "Hard" };

interface RecipeThumbProps {
  title: string;
  src: string | null;
  className?: string;
}

export function RecipeThumb({ title, src, className }: RecipeThumbProps) {
  return (
    <div className={cn("relative size-[72px] shrink-0 overflow-hidden rounded-xl bg-basil/10", className)}>
      {src ? (
        <Image src={src} alt="" fill sizes="72px" className="object-cover" />
      ) : (
        <span className="flex size-full items-center justify-center font-display text-2xl font-semibold text-basil">
          {title.charAt(0).toUpperCase()}
        </span>
      )}
    </div>
  );
}

function meta(recipe: Recipe): string {
  const total = recipe.prepTime + recipe.cookTime;
  const parts = [total > 0 ? formatDuration(total) : null, difficultyLabel[recipe.difficulty]];
  return parts.filter(Boolean).join(" · ");
}

/** Why a recipe is (or isn't quite) possible with the food at home. */
function AvailabilityNote({ availability }: { availability: NonNullable<Recipe["availability"]> }) {
  if (availability.level === "none") return null;
  return (
    <p
      className={cn(
        "mt-0.5 line-clamp-1 text-sm font-medium",
        availability.level === "almost" ? "text-ink/70" : "text-basil",
      )}
    >
      {availability.level === "ready" && "Can cook"}
      {availability.level === "check" && "Can cook, check amounts"}
      {availability.level === "almost" && `Missing ${availability.missing.join(", ")}`}
    </p>
  );
}

interface RecipeRowProps {
  recipe: Recipe;
}

export function RecipeRow({ recipe }: RecipeRowProps) {
  return (
    <li>
      <Link
        href={`/recipes/${recipe.slug}`}
        className={cn(
          "flex min-h-[88px] items-center gap-3 rounded-2xl px-2 py-2 transition-colors active:bg-steam/60",
          "md:border md:border-steam md:bg-card md:hover:border-basil/40",
        )}
      >
        <RecipeThumb title={recipe.title} src={recipe.featuredImage} />
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-base font-semibold leading-snug text-ink">{recipe.title}</p>
          <p className="mt-0.5 flex items-center gap-2 text-sm text-muted-foreground">
            <span>{meta(recipe)}</span>
            {!recipe.published && (
              <span className="rounded-full bg-caramel-tint px-2 py-0.5 text-xs font-medium text-caramel">Draft</span>
            )}
          </p>
          {recipe.availability && <AvailabilityNote availability={recipe.availability} />}
        </div>
      </Link>
    </li>
  );
}
