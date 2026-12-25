import { describe, expect, it } from "vitest";

import { computeAvailability, groupStock, proposeDeductions, type RecipeRow, type StockPack } from "@/lib/recipe-availability";

const G = { name: "Gramme", abbreviation: "g" };
const PC = { name: "Pièce", abbreviation: "pc" };
const CAS = { name: "Cuillère à soupe", abbreviation: "cas" };

const row = (id: string, quantity: number, unit: RecipeRow["unit"] = G, alwaysHave = false): RecipeRow => ({
  ingredientId: id,
  quantity,
  unit,
  ingredient: { name: id, alwaysHave },
});
let n = 0;
const pack = (ingredientId: string, remaining: number, p: Partial<StockPack> = {}): StockPack => ({
  id: `p${++n}`,
  ingredientId,
  productName: ingredientId,
  remaining,
  baseUnit: "GRAM",
  packSize: 1000,
  expiresAt: null,
  ...p,
});
const check = (rows: RecipeRow[], packs: StockPack[], ratio = 1) => computeAvailability(rows, groupStock(packs), ratio);

describe("computeAvailability", () => {
  it("is ready when every amount is covered, across packs", () => {
    expect(check([row("farine", 300)], [pack("farine", 100), pack("farine", 200)]).level).toBe("ready");
  });
  it("scales with the servings", () => {
    const a = check([row("farine", 300), row("sucre", 1), row("beurre", 1), row("lait", 1)],
      [pack("farine", 400), pack("sucre", 9), pack("beurre", 9), pack("lait", 9)], 2);
    expect(a.items[0].status).toBe("short");
    expect(a.level).toBe("almost");
  });
  it("adds up an ingredient listed twice", () => {
    expect(check([row("farine", 300), row("farine", 300)], [pack("farine", 500)]).items).toMatchObject([
      { status: "short", needed: { value: 600 } },
    ]);
  });
  it("asks to check when amounts can't be compared", () => {
    expect(check([row("oignon", 2, PC)], [pack("oignon", 1, { packSize: null, baseUnit: "PIECE" })]).level).toBe("check");
    expect(check([row("oignon", 2, PC)], [pack("oignon", 500)]).level).toBe("check");
    expect(check([row("oignon", 0, PC)], [pack("oignon", 500)]).level).toBe("check");
  });
  it("lists a recipe from 75% found, not below", () => {
    const rows = ["a", "b", "c", "d"].map((i) => row(i, 10));
    const three = ["a", "b", "c"].map((i) => pack(i, 50));
    expect(check(rows, three)).toMatchObject({ level: "almost", missing: ["d"] });
    expect(check(rows, three.slice(1)).level).toBe("none");
  });
  it("leaves staples out of the count", () => {
    const a = check([row("sel", 5, G, true), row("farine", 10)], [pack("farine", 50)]);
    expect(a.level).toBe("ready");
    expect(check([row("sel", 5, G, true)], []).level).toBe("none");
  });
  it("reports the earliest date", () => {
    const a = check([row("lait", 10)], [pack("lait", 50, { expiresAt: "2026-05-02" }), pack("lait", 50, { expiresAt: "2026-05-01" })]);
    expect(a.firstExpiry).toBe("2026-05-01");
  });
});

describe("proposeDeductions", () => {
  it("takes from the earliest date first and leaves unmeasured packs to the cook", () => {
    const late = pack("lait", 100, { expiresAt: "2026-06-01" });
    const soon = pack("lait", 80, { expiresAt: "2026-05-01" });
    const bag = pack("oignon", 1, { packSize: null, baseUnit: "PIECE" });
    const rows = [row("lait", 120), row("oignon", 1, CAS)];
    const stock = groupStock([late, soon, bag]);
    expect(proposeDeductions(computeAvailability(rows, stock).items, stock).map((d) => [d.pack.id, d.amount])).toEqual([
      [soon.id, 80],
      [late.id, 40],
      [bag.id, null],
    ]);
  });
});
