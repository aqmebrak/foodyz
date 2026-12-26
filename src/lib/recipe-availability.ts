import type { BaseUnit } from "@prisma/client";

import { toBaseAmount, type UnitRef } from "@/lib/units";

/** Below this share of ingredients found at home, a recipe is not proposed. */
export const MIN_SHARE = 0.75;

const EPSILON = 1e-6;

export type IngredientStatus = "staple" | "have" | "check" | "short" | "missing";
/** ready: enough of everything. check: all there, some amounts to eyeball. almost: >= 75% there. */
export type AvailabilityLevel = "ready" | "check" | "almost" | "none";

export interface RecipeRow {
  ingredientId: string;
  quantity: number;
  unit: UnitRef | null;
  ingredient: { name: string; alwaysHave: boolean };
}

/** One usable pack at home that is linked to an ingredient. */
export interface StockPack {
  id: string;
  ingredientId: string;
  productName: string;
  remaining: number;
  baseUnit: BaseUnit;
  packSize: number | null;
  expiresAt: string | null;
}

export interface IngredientAvailability {
  ingredientId: string;
  name: string;
  status: IngredientStatus;
  /** Null when the recipe amount can't be measured. */
  needed: { base: BaseUnit; value: number } | null;
}

export interface Availability {
  level: AvailabilityLevel;
  items: IngredientAvailability[];
  /** Names of short or missing ingredients. */
  missing: string[];
  /** Earliest date among packs this recipe would use. */
  firstExpiry: string | null;
}

export function groupStock(packs: StockPack[]): Map<string, StockPack[]> {
  const map = new Map<string, StockPack[]>();
  for (const p of packs) {
    const list = map.get(p.ingredientId);
    if (list) list.push(p);
    else map.set(p.ingredientId, [p]);
  }
  return map;
}

function sumNeeded(rows: RecipeRow[], ratio: number): IngredientAvailability["needed"] {
  const amounts = rows.map((r) => toBaseAmount(r.quantity * ratio, r.unit));
  const base = amounts[0]?.base;
  if (!base) return null;
  let value = 0;
  for (const a of amounts) {
    if (a?.base !== base) return null;
    value += a.value;
  }
  return { base, value };
}

function statusOf(needed: IngredientAvailability["needed"], packs: StockPack[]): IngredientStatus {
  if (packs.length === 0) return "missing";
  if (!needed) return "check";
  const comparable = packs.filter((p) => p.packSize !== null && p.baseUnit === needed.base);
  const have = comparable.reduce((sum, p) => sum + p.remaining, 0);
  if (have + EPSILON >= needed.value) return "have";
  // Another pack we can't measure might cover the gap.
  return comparable.length < packs.length ? "check" : "short";
}

export function computeAvailability(
  rows: RecipeRow[],
  stock: Map<string, StockPack[]>,
  ratio = 1,
): Availability {
  const byIngredient = new Map<string, RecipeRow[]>();
  for (const r of rows) {
    byIngredient.set(r.ingredientId, [...(byIngredient.get(r.ingredientId) ?? []), r]);
  }

  const items: IngredientAvailability[] = [];
  let firstExpiry: string | null = null;
  for (const [ingredientId, group] of byIngredient) {
    const { name, alwaysHave } = group[0].ingredient;
    const needed = sumNeeded(group, ratio);
    if (alwaysHave) {
      items.push({ ingredientId, name, status: "staple", needed });
      continue;
    }
    const packs = stock.get(ingredientId) ?? [];
    items.push({ ingredientId, name, status: statusOf(needed, packs), needed });
    for (const p of packs) {
      if (p.expiresAt && (!firstExpiry || p.expiresAt < firstExpiry)) firstExpiry = p.expiresAt;
    }
  }

  const counted = items.filter((i) => i.status !== "staple");
  const lacking = counted.filter((i) => i.status === "missing" || i.status === "short");
  const share = counted.length ? (counted.length - lacking.length) / counted.length : 0;

  let level: AvailabilityLevel = "none";
  if (counted.length > 0 && lacking.length === 0) {
    level = counted.some((i) => i.status === "check") ? "check" : "ready";
  } else if (share >= MIN_SHARE) {
    level = "almost";
  }
  return { level, items, missing: lacking.map((i) => i.name), firstExpiry };
}

export interface Deduction {
  pack: StockPack;
  /** Null: the recipe amount isn't comparable, the cook says how much went. */
  amount: number | null;
}

/** What cooking would take from each pack, earliest date first. */
export function proposeDeductions(items: IngredientAvailability[], stock: Map<string, StockPack[]>): Deduction[] {
  const out: Deduction[] = [];
  for (const item of items) {
    if (item.status === "staple") continue;
    const packs = [...(stock.get(item.ingredientId) ?? [])].sort((a, b) =>
      (a.expiresAt ?? "9999").localeCompare(b.expiresAt ?? "9999"),
    );
    let left = item.needed?.value ?? 0;
    for (const pack of packs) {
      if (!item.needed || pack.packSize === null || pack.baseUnit !== item.needed.base) {
        out.push({ pack, amount: null });
        continue;
      }
      if (left <= EPSILON) continue;
      const amount = Math.min(left, pack.remaining);
      left -= amount;
      out.push({ pack, amount: Math.round(amount * 100) / 100 });
    }
  }
  return out;
}
