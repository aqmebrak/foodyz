"use client";

import { Check, CircleHelp, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { cn, formatDuration, timeTile } from "@/lib/utils";

import type { Recipe } from "./types";

const difficultyLabel: Record<string, string> = { EASY: "Easy", MEDIUM: "Medium", HARD: "Hard" };

interface RecipeThumbProps {
  title: string;
  src: string | null;
  /** Total time, shown when there is no photo. */
  minutes: number;
  className?: string;
}

export function RecipeThumb({ title, src, minutes, className }: RecipeThumbProps) {
  const time = timeTile(minutes);
  return (
    <div className={cn("relative size-[60px] shrink-0 overflow-hidden rounded-lg bg-basil-tint text-basil", className)}>
      {src ? (
        <Image src={src} alt="" fill sizes="96px" className="object-cover" />
      ) : (
        <span className="flex size-full flex-col items-center justify-center font-display leading-none">
          <span className={cn("font-bold", time && time.value.length > 2 ? "text-base" : "text-2xl")}>
            {time?.value ?? title.charAt(0).toUpperCase()}
          </span>
          {time?.unit && <span className="mt-0.5 font-sans text-xs font-semibold">{time.unit}</span>}
        </span>
      )}
    </div>
  );
}

function meta(recipe: Recipe): string {
  const total = recipe.prepTime + recipe.cookTime;
  // Without a photo the tile already shows the time.
  const time = recipe.featuredImage && total > 0 ? formatDuration(total) : null;
  const parts = [time, difficultyLabel[recipe.difficulty]];
  return parts.filter(Boolean).join(" · ");
}

const STATUS = {
  ready: { icon: Check, className: "text-basil" },
  check: { icon: CircleHelp, className: "text-caramel" },
  almost: { icon: X, className: "text-muted-foreground" },
};

/** Why a recipe is (or isn't quite) possible with the food at home. */
function AvailabilityNote({ availability }: { availability: NonNullable<Recipe["availability"]> }) {
  if (availability.level === "none") return null;
  const { icon: Icon, className } = STATUS[availability.level];
  return (
    <p className={cn("mt-0.5 flex items-center gap-1.5 text-sm font-semibold", className)}>
      <Icon className="size-3.5 shrink-0" />
      <span className="line-clamp-1">
        {availability.level === "ready" && "Ready to cook"}
        {availability.level === "check" && "Check amounts"}
        {availability.level === "almost" && `Missing ${availability.missing.join(", ")}`}
      </span>
    </p>
  );
}

interface RecipeRowProps {
  recipe: Recipe;
}

export function RecipeRow({ recipe }: RecipeRowProps) {
  return (
    <li className="border-b border-steam">
      <Link
        href={`/recipes/${recipe.slug}`}
        className="flex min-h-[84px] items-center gap-3 py-3 transition-colors hover:bg-basil-tint/50 active:bg-steam/60"
      >
        <RecipeThumb
          title={recipe.title}
          src={recipe.featuredImage}
          minutes={recipe.prepTime + recipe.cookTime}
        />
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
