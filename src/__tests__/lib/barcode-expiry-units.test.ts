import { describe, expect, it } from "vitest";

import { isStoreCode, normalizeBarcode } from "@/lib/barcode";
import { addDays, addMonths, datePassQueue, daysUntil, expiryGroup, isUnsafe, todayInParis } from "@/lib/expiry";
import { confidentIngredient, suggestIngredient } from "@/lib/ingredient-match";
import { formatAmount, formatStock, parseQuantityText, toBaseAmount } from "@/lib/units";

describe("normalizeBarcode", () => {
  it("accepts EAN-13, EAN-8 and UPC-A, refuses a wrong check digit", () => {
    expect(normalizeBarcode("3017620422003")).toBe("3017620422003");
    expect(normalizeBarcode("3017 6204 22003")).toBe("3017620422003");
    expect(normalizeBarcode("96385074")).toBe("96385074");
    expect(normalizeBarcode("036000291452")).toBe("0036000291452");
    expect(normalizeBarcode("3017620422004")).toBeNull();
    expect(normalizeBarcode("abc")).toBeNull();
  });
  it("spots codes printed by the shop", () => {
    expect(isStoreCode("2100000000005")).toBe(true);
    expect(isStoreCode("0200000000004")).toBe(true);
    expect(isStoreCode("3017620422003")).toBe(false);
  });
});

describe("expiry", () => {
  it("uses the date in Paris", () => {
    expect(todayInParis(new Date("2026-06-30T22:30:00Z"))).toBe("2026-07-01");
  });
  it("counts days across a clock change", () => {
    expect(daysUntil("2026-03-30", "2026-03-28")).toBe(2);
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
  });
  it("is unsafe only after a use-by date", () => {
    const today = "2026-05-10";
    expect(isUnsafe({ expiresAt: "2026-05-10", dateKind: "USE_BY" }, today)).toBe(false);
    expect(isUnsafe({ expiresAt: "2026-05-09", dateKind: "USE_BY" }, today)).toBe(true);
    expect(isUnsafe({ expiresAt: "2026-05-09", dateKind: "BEST_BEFORE" }, today)).toBe(false);
    expect(expiryGroup("2026-05-09", today)).toBe("expired");
  });
});

describe("units", () => {
  it("converts the app's own units", () => {
    expect(toBaseAmount(2, { name: "Kilogramme", abbreviation: "kg" })).toEqual({ base: "GRAM", value: 2000 });
    expect(toBaseAmount(23, { name: "Centilitre", abbreviation: "cL" })).toEqual({ base: "MILLILITRE", value: 230 });
  });
  it("can't measure a zero quantity", () => {
    expect(toBaseAmount(0, { name: "Pièce", abbreviation: "pc" })).toBeNull();
  });
  it("formats stock", () => {
    expect(formatAmount(1500, "GRAM")).toBe("1.5 kg");
    expect(formatStock(0.5, { packSize: null, baseUnit: "PIECE" })).toBe("50% of a pack");
  });
  it("reads an amount out of a label", () => {
    expect(parseQuantityText("Barq. 140g Pavés")).toEqual({ packSize: 140, baseUnit: "GRAM" });
    expect(parseQuantityText("1,5 L")).toEqual({ packSize: 1500, baseUnit: "MILLILITRE" });
    expect(parseQuantityText("12 pcs")).toEqual({ packSize: 12, baseUnit: "PIECE" });
    expect(parseQuantityText("6 œufs")).toEqual({ packSize: 6, baseUnit: "PIECE" });
  });
  it("isn't fooled by other numbers", () => {
    for (const label of ["Crème 30% Mg", "Couscous 5min", "Lessive 16 Lavages", "Farine T65", "Skyr 0% MG"]) {
      expect(parseQuantityText(label), label).toBeNull();
    }
  });
});

describe("ingredient guesses", () => {
  const list = ["avocat", "huile", "huile d'olive", "pomme", "noisette"].map((name) => ({ id: name, name }));
  it("prefers the most specific name", () => {
    expect(suggestIngredient("Huile d'Olive Vierge Extra", list)?.id).toBe("huile d'olive");
    expect(suggestIngredient("Avocats Hass", list)?.id).toBe("avocat");
    expect(suggestIngredient("Beurre", list)).toBeNull();
  });
  it("is confident only when the product opens with it", () => {
    expect(confidentIngredient("Avocat Hass Bio", list)?.id).toBe("avocat");
    expect(suggestIngredient("Compote pomme", list)?.id).toBe("pomme");
    expect(confidentIngredient("Compote pomme", list)).toBeNull();
  });
});

describe("datePassQueue", () => {
  const pack = (name: string, location: "FRIDGE" | "FREEZER" | "CUPBOARD", expiresAt: string | null = null, noDate = false) => ({
    location,
    expiresAt,
    noDate,
    product: { name },
  });

  it("holds the packs still to date, in the order you walk past them", () => {
    const queue = datePassQueue([
      pack("riz", "CUPBOARD"),
      pack("yaourt", "FRIDGE"),
      pack("petits pois", "FREEZER"),
      pack("beurre", "FRIDGE"),
      pack("lait", "FRIDGE", "2027-01-01"),
      pack("bananes", "CUPBOARD", null, true),
    ]);
    expect(queue.map((p) => p.product.name)).toEqual(["beurre", "yaourt", "petits pois", "riz"]);
  });
});
