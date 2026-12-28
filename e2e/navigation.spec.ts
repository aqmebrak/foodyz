import { expect, test } from "@playwright/test";

// Desktop sidebar: everyday screens up top, data management in a collapsible "Admin" submenu at the bottom.

test.describe("Desktop sidebar", () => {
  test.beforeEach(({ page }) => {
    test.skip((page.viewportSize()?.width ?? 1280) < 768, "sidebar is desktop-only (md+)");
  });

  test("shows everyday items directly and keeps admin items in a collapsed submenu", async ({ page }) => {
    await page.goto("/recipes");
    const main = page.getByRole("navigation", { name: "Main" });
    for (const name of ["Recipes", "Inventory", "Flan map"]) {
      await expect(main.getByRole("link", { name })).toBeVisible();
    }
    for (const name of ["Tags", "Ingredients", "Units", "Manage flans", "Flan shops"]) {
      await expect(main.getByRole("link", { name })).toHaveCount(0);
    }

    const admin = page.getByRole("button", { name: "Admin" });
    await expect(admin).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByRole("navigation", { name: "Admin" })).toHaveCount(0);

    await admin.click();
    await expect(admin).toHaveAttribute("aria-expanded", "true");
    const adminNav = page.getByRole("navigation", { name: "Admin" });
    for (const name of ["Tags", "Ingredients", "Units", "Manage flans", "Flan shops"]) {
      await expect(adminNav.getByRole("link", { name })).toBeVisible();
    }
  });

  test("opens the Admin submenu on an admin route and marks the page as current", async ({ page }) => {
    await page.goto("/flans/shops");
    await expect(page.getByRole("button", { name: "Admin" })).toHaveAttribute("aria-expanded", "true");
    await expect(
      page.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: "Flan shops" }),
    ).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("heading", { name: "Flan shops" })).toBeVisible();
    // "Manage flans" (/flans) is a sibling, not the parent: it must not light up too.
    await expect(
      page.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: "Manage flans" }),
    ).not.toHaveAttribute("aria-current", "page");
  });

  test("Recipes stays highlighted on the new-recipe page", async ({ page }) => {
    await page.goto("/recipes/new");
    const main = page.getByRole("navigation", { name: "Main" });
    await expect(main.getByRole("link", { name: "Recipes", exact: true })).toHaveAttribute("aria-current", "page");
  });
});

test.describe("Phone navigation", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("has four tabs and no global add button", async ({ page }) => {
    await page.goto("/recipes");
    const main = page.getByRole("navigation", { name: "Main" });
    for (const name of ["Recipes", "Inventory", "Flans"]) {
      await expect(main.getByRole("link", { name, exact: true })).toBeVisible();
    }
    await expect(main.getByRole("button", { name: "More" })).toBeVisible();
    await expect(main.getByRole("link", { name: "New recipe" })).toHaveCount(0);
  });

  test("adds a recipe from the Recipes header", async ({ page }) => {
    await page.goto("/recipes");
    await page.getByRole("link", { name: "New recipe" }).click();
    await expect(page).toHaveURL(/\/recipes\/new$/);
    await expect(
      page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Recipes", exact: true }),
    ).toHaveAttribute("aria-current", "page");
  });

  test("More sheet links to the shop editing view", async ({ page }) => {
    await page.goto("/recipes");
    await page.getByRole("button", { name: "More" }).click();
    await page.getByRole("link", { name: "Flan shops" }).click();
    await expect(page).toHaveURL(/\/flans\/shops$/);
  });
});

test.describe("Tablet layout", () => {
  test.use({ viewport: { width: 820, height: 1180 } });

  test("uses an icon rail so the flan map keeps its room", async ({ page }) => {
    await page.goto("/flan");
    const main = page.getByRole("navigation", { name: "Main" });
    for (const name of ["Recipes", "Inventory", "Flan map"]) {
      await expect(main.getByRole("link", { name })).toBeVisible();
    }
    await expect(page.getByRole("button", { name: "Admin" })).toBeVisible();
    expect((await main.boundingBox())!.width).toBeLessThan(90);
    await expect(page.locator(".leaflet-container")).toBeVisible();
    expect((await page.locator(".leaflet-container").boundingBox())!.width).toBeGreaterThanOrEqual(400);
  });
});
