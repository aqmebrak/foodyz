import { describe, expect, it } from "vitest";

import manifest from "@/app/manifest";

describe("web app manifest", () => {
  const m = manifest();

  it("has id, scope and lang, and doesn't lock the orientation", () => {
    expect(m.id).toBe("/");
    expect(m.scope).toBe("/");
    expect(m.lang).toBe("en");
    expect(m.orientation).toBeUndefined();
    expect(m.description).toBe("Recipes, food at home and flan map.");
  });

  it("has categories", () => {
    expect(m.categories).toContain("food");
  });

  it("has shortcuts for the jobs done on the phone", () => {
    expect(m.shortcuts?.map((s) => [s.name, s.url])).toEqual([
      ["What can we cook", "/recipes?home=1"],
      ["Inventory", "/inventory"],
      ["New recipe", "/recipes/new"],
    ]);
  });

  it("theme_color and background_color are the page colour", () => {
    expect(m.theme_color).toBe("#FBFCFA");
    expect(m.background_color).toBe("#FBFCFA");
  });

  it("still has 192, 512 and maskable icons", () => {
    const icons = m.icons ?? [];
    expect(icons.some((i) => i.sizes === "192x192")).toBe(true);
    expect(icons.some((i) => i.sizes === "512x512" && i.purpose === "any")).toBe(true);
    expect(icons.some((i) => i.purpose === "maskable")).toBe(true);
  });
});
