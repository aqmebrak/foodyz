import { describe, expect, it, vi } from "vitest";

import { type InventoryItem, toUsableStock } from "@/lib/inventory";
import { mealSummary } from "@/lib/meal-summary";
import type { AvailabilityLevel } from "@/lib/recipe-availability";

vi.mock("@/lib/db", () => ({ db: {} }));

const TODAY = "2026-12-28";

function recipe(level: AvailabilityLevel, names: string[], over: { published?: boolean; household?: boolean } = {}) {
  return {
    published: over.published ?? true,
    tags: [{ tag: { name: "T", household: over.household ?? false } }],
    availability: { level, missing: [], firstExpiry: null },
    ingredients: names.map((name) => ({ ingredientId: name, ingredient: { name } })),
  };
}

function pack(ingredientId: string, expiresAt: string | null) {
  return { id: `${ingredientId}-${expiresAt}`, ingredientId, productName: "p", remaining: 1, baseUnit: "PIECE" as const, packSize: null, expiresAt };
}

describe("mealSummary", () => {
  it("counts published food recipes the stock covers", () => {
    const recipes = [
      recipe("ready", []),
      recipe("check", []),
      recipe("almost", []),
      recipe("none", []),
      recipe("ready", [], { published: false }),
      recipe("ready", [], { household: true }),
    ];
    expect(mealSummary(recipes, [], TODAY).count).toBe(3);
  });

  it("names the ingredients to use first, soonest first, without repeats", () => {
    const recipes = [recipe("ready", ["jambon", "lait", "farine"]), recipe("none", ["beurre"])];
    const packs = [
      pack("jambon", "2026-12-30"),
      pack("jambon", "2026-12-31"),
      pack("lait", "2026-12-20"),
      pack("farine", "2027-01-20"),
      pack("beurre", "2026-12-28"),
    ];
    expect(mealSummary(recipes, packs, TODAY).useSoon).toEqual(["lait", "jambon"]);
  });

  it("names two at most, and none when nothing is due", () => {
    const recipes = [recipe("ready", ["a", "b", "c"])];
    const due = [pack("a", "2026-12-29"), pack("b", "2026-12-30"), pack("c", "2026-12-31")];
    expect(mealSummary(recipes, due, TODAY).useSoon).toEqual(["a", "b"]);
    expect(mealSummary(recipes, [pack("a", null), pack("b", "2027-02-01")], TODAY).useSoon).toEqual([]);
  });
});

describe("toUsableStock", () => {
  const item = (id: string, ingredientId: string | null, expiresAt: string | null, dateKind: "USE_BY" | "BEST_BEFORE" | null) =>
    ({
      id,
      location: "FRIDGE",
      remaining: 1,
      expiresAt,
      dateKind,
      product: { id: "x", barcode: null, name: id, brand: null, imageUrl: null, packSize: null, baseUnit: "PIECE", ingredientId },
    }) as InventoryItem;

  it("keeps linked packs that are safe to eat", () => {
    const items = [
      item("linked", "i", null, null),
      item("unlinked", null, null, null),
      item("unsafe", "i", "2026-12-27", "USE_BY"),
      item("stale", "i", "2026-12-27", "BEST_BEFORE"),
    ];
    expect(toUsableStock(items, TODAY).map((p) => p.id)).toEqual(["linked", "stale"]);
  });
});
