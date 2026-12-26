import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchOffProduct, fetchOffProducts, parseOffProduct, parseSearchHit } from "@/lib/open-food-facts";
import { retryDelay } from "@/lib/retry-delay";

const set = (nutrients: object, extra: object = {}) => ({ aggregated_set: { per: "100g", nutrients, ...extra } });

afterEach(() => vi.unstubAllGlobals());

describe("parseOffProduct", () => {
  it("reads identity, pack and nutrition", () => {
    const draft = parseOffProduct({
      product: {
        product_name: "Oats",
        product_name_fr: "Flocons",
        brands: "Moulin, Autre",
        quantity: "500 g",
        product_quantity: "500",
        product_quantity_unit: "g",
        image_front_small_url: "https://images.openfoodfacts.org/images/products/1.jpg",
        nutrition: set({ "energy-kcal": { value: 370 }, salt: { value_computed: 0.02 }, fiber: { value: 9, source: "estimate" } }),
      },
    });
    expect(draft).toMatchObject({ name: "Flocons", brand: "Moulin", packSize: 500, baseUnit: "GRAM", packs: 1, energyKcal: 370, salt: 0.02 });
    // Unknown is never 0, and a guess isn't a label.
    expect(draft?.sugars).toBeNull();
    expect(draft?.fibre).toBeNull();
  });
  it("splits a multipack and reads eggs as pieces", () => {
    const pack = (p: object) => parseOffProduct({ product: { product_name: "x", ...p } });
    expect(pack({ quantity: "6x1L", product_quantity: 6000, product_quantity_unit: "ml" })).toMatchObject({ packSize: 1000, packs: 6 });
    expect(pack({ quantity: "12 pcs" })).toMatchObject({ packSize: 12, baseUnit: "PIECE" });
    expect(pack({})).toMatchObject({ packSize: null, baseUnit: "PIECE" });
  });
  it("ignores values for the prepared product, foreign images and nameless entries", () => {
    expect(
      parseOffProduct({ product: { product_name: "Soup", nutrition: set({ salt: { value: 1 } }, { preparation: "prepared" }) } })?.salt,
    ).toBeNull();
    expect(parseOffProduct({ product: { product_name: "x", image_front_small_url: "https://evil.test/a.jpg" } })?.imageUrl).toBeNull();
    expect(parseOffProduct({ product: {} })).toBeNull();
    expect(parseOffProduct(null)).toBeNull();
  });
});

describe("parseSearchHit", () => {
  it("reads the flat nutrition of the search", () => {
    const hit = parseSearchHit({
      code: "3017620422003",
      product_name: "Spread",
      nutriments: { "energy-kcal_100g": 539, proteins_100g: 6.3, salt_100g: "0.1" },
    });
    expect(hit).toMatchObject({ barcode: "3017620422003", draft: { energyKcal: 539, protein: 6.3, salt: null, lactose: null } });
  });
});

describe("requests", () => {
  const stub = (status: number, body: unknown = {}) =>
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status })));

  it("tells unknown from unavailable", async () => {
    stub(404);
    expect(await fetchOffProduct("3017620422003")).toEqual({ status: "not_found" });
    stub(503);
    expect(await fetchOffProduct("3017620422003")).toEqual({ status: "unavailable" });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
    expect(await fetchOffProduct("3017620422003")).toEqual({ status: "unavailable" });
  });
  it("answers null when the search is overloaded, and keys results by barcode", async () => {
    stub(503);
    expect(await fetchOffProducts(["3017620422003"])).toBeNull();
    stub(200, { products: [{ code: "3017620422003", product_name: "Spread" }, { code: "nope" }] });
    expect(Object.keys((await fetchOffProducts(["3017620422003"]))!)).toEqual(["3017620422003"]);
  });
});

describe("limits", () => {
  it("never sends more than 8 searches or 12 product reads in a minute", async () => {
    vi.useFakeTimers();
    try {
      vi.advanceTimersByTime(120_000); // forget the calls made by the tests above
      const fetch = vi.fn().mockImplementation(async () => new Response("{}", { status: 503 }));
      vi.stubGlobal("fetch", fetch);
      for (let i = 0; i < 20; i++) expect(await fetchOffProducts(["3017620422003"])).toBeNull();
      expect(fetch).toHaveBeenCalledTimes(8);
      for (let i = 0; i < 20; i++) {
        expect(await fetchOffProduct("3017620422003")).toEqual({ status: "unavailable" });
      }
      expect(fetch).toHaveBeenCalledTimes(20);
      vi.advanceTimersByTime(60_000);
      await fetchOffProducts(["3017620422003"]);
      expect(fetch).toHaveBeenCalledTimes(21);
    } finally {
      vi.useRealTimers();
    }
  });
  it("waits longer after each refusal", () => {
    expect([1, 2, 3].map((n) => retryDelay(n, 0))).toEqual([5000, 10_000, 20_000]);
    expect(retryDelay(1, 1)).toBe(6000);
  });
});
